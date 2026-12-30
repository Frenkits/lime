# Prove automatiche nascoste, copia di tutto e ripristino, Anteprima con alert, prompt, moduli e localStorage.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8805','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chromium');E=[]
    def page(files=None,active=None):
        c=b.new_context(viewport={'width':1300,'height':850},accept_downloads=True);c.route('https://fonts.*/**',lambda r:r.abort());g=c.new_page()
        g.on('pageerror',lambda e:E.append(str(e)));g.goto('http://localhost:8805/');g.wait_for_selector('#views button')
        if files:
            g.evaluate("([f,a])=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:[a],active:a,snaps:[]});localStorage.lime=JSON.stringify(d)}",[files,active]);load(g)
        return g
    def load(g):
        g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda g:json.loads(g.evaluate('localStorage.lime'))
    def out(g,tab='Console'):
        g.click(f'#btabs button:text-is("{tab}")',timeout=5000);return g.inner_text('#out')
    def run(g,wait=1300):
        g.click('#brun');g.wait_for_timeout(wait);return out(g)
    tab=lambda g:g.inner_text('#btabs button.on')

    # 1. La prova al salvataggio non disturba
    for label,other in (('pagina',{'b.js':'document.title=1;while(true){}\n','altra.html':'<script src="b.js"></script>'}),('file .js',{'b.js':'while(true){}\n'})):
        g=page({'index.html':'<h1>Gioco</h1><script src="main.js"></script>','main.js':"let n=0;setInterval(()=>console.log('gira',++n),200)\n",**other},'index.html')
        run(g,800);g.click('#side button:text-is("b.js")');out(g);g.evaluate("window.mio=document.querySelector('#prev iframe')")
        g.click('#bsave');g.wait_for_timeout(2000);ok(label+': la scheda non cambia',tab(g)=='Console');n=out(g).count('gira ');g.wait_for_timeout(1200)
        ok(label+': il mio programma continua',g.evaluate("document.querySelector('#prev iframe')===window.mio") and out(g).count('gira ')>n and g.locator('#bstop').is_visible())
        ok(label+': nessuna prova rimasta aperta',g.locator('iframe.lime-test').count()==0)
        ok(label+': il registro dice cosa è successo',('saltata' in out(g)) if label=='pagina' else 'eseguito b.js' in out(g))
    g=page({'index.html':'<script src="main.js"></script>','main.js':'document.title=1;while(true){}\n'},'main.js');g.click('#bsave');g.wait_for_timeout(2500)
    g.click('#side button:text-is("Nuovo file")');g.keyboard.type('dopo.js');g.keyboard.press('Enter');g.click('#ed .view-lines');g.keyboard.type('console.log("riparte")')
    g.keyboard.press('Control+k');g.keyboard.type('esegui il file aperto');g.keyboard.press('Enter');g.wait_for_timeout(1500);ok('dopo una prova in ciclo, Esegui funziona','riparte' in out(g))
    g=page({'index.html':'<script src="main.js"></script>','main.js':"alert('da prova');localStorage.setItem('x','prova');console.log('fatto')\n"},'main.js');seen=[]
    g.on('dialog',lambda d:(seen.append(d.message),d.accept()));g.click('#bsave');g.wait_for_timeout(1800)
    ok('la prova non apre finestre né salva dati',seen==[] and not S(g).get('previewData') and 'prova · fatto' in out(g))

    # 3. Anteprima
    page3="""<script>
alert('ciao');const nome=prompt('nome?');console.log('risposta',nome,confirm('sicuro?'))
localStorage.setItem('visite',String(+(localStorage.getItem('visite')||0)+1));localStorage.tema='scuro';sessionStorage.setItem('s','1')
console.log('visite',localStorage.visite,localStorage.tema,Object.keys(localStorage).join(','),JSON.stringify(localStorage).length>2)
console.log('origine',self.origin)
try{parent.localStorage.getItem('lime');console.log('LETTO')}catch(e){console.log('dati di LIME protetti')}
</script>"""
    g=page({'index.html':page3},'index.html');seen=[]
    g.on('dialog',lambda d:(seen.append(d.type),d.accept('Anna') if d.type=='prompt' else d.accept()));t=run(g)
    ok('alert, prompt e confirm',seen==['alert','prompt','confirm'] and 'risposta Anna true' in t)
    ok('localStorage funziona','visite 1 scuro visite,tema true' in t);ok('isolata dai dati di LIME','origine null' in t and 'dati di LIME protetti' in t)
    t=run(g);ok('i dati restano alla volta dopo','visite 2 scuro' in t)
    load(g);ok('e dopo il riavvio','visite 3 scuro' in run(g))
    g.keyboard.press('Control+k');g.keyboard.type('cancella i dati salvati');g.keyboard.press('Enter');ok('si possono cancellare','visite 1 ' in run(g))
    form="""<form id=f><input name=nome value=Anna><input name=pw type=password value=segreta><button>Invia</button></form><form id=g onsubmit="event.preventDefault();console.log('gestito dalla pagina')"><button>Due</button></form>"""
    g=page({'index.html':form},'index.html');g.click('#brun');g.wait_for_timeout(1000);fr=g.frame_locator('#prev iframe')
    fr.locator('button:text("Invia")').click();g.wait_for_timeout(300);fr.locator('button:text("Due")').click();g.wait_for_timeout(300);t=out(g)
    ok('modulo senza gestione: dice cosa invierebbe','Modulo inviato (nessun server): nome=Anna, pw=***' in t and 'segreta' not in t)
    ok('modulo gestito dalla pagina','gestito dalla pagina' in t and t.count('Modulo inviato')==1)
    g=page({'index.html':"<script>for(let i=0;i<100;i++)alert(i);console.log('finito')</script>"},'index.html');seen=[]
    g.on('dialog',lambda d:(seen.append(1),d.accept()));t=run(g,2500);ok('troppi alert si fermano da soli',len(seen)==20 and 'finito' in t)

    # 2. Copia di tutto e ripristino in un browser pulito, con Git
    g=page({'main.js':'const versione=1;\n'},'main.js')
    g.click('#views button:text-is("Git")');g.click('#side button:text-is("Inizializza Git")');g.fill('#dlg [aria-label="Nome"]','Prova');g.click('#dlg button:text-is("Continua")');g.wait_for_selector('#side >> text=Primo commit')
    g.click('#ed .view-lines');g.keyboard.press('Control+End');g.keyboard.type('// secondo');g.fill('#side [aria-label="Messaggio del commit"]','Secondo commit');g.click('#side button:text-is("Commit (tutto)")');g.wait_for_selector('#side >> text=Secondo commit')
    g.click('#views button:text-is("Snapshot")');g.click('#side button:text-is("Crea snapshot")');g.wait_for_function("JSON.parse(localStorage.lime).snaps.every(s=>!s.files)")
    g.select_option('#project','+new');g.fill('#dlg input','Secondo');g.click('#dlg button:text-is("Crea progetto")');g.wait_for_timeout(500)
    g.evaluate("sessionStorage.setItem('lime-session',JSON.stringify({github:{key:'ghp_SEGRETISSIMO123',origin:'https://api.github.com'}}))")
    def save(g):
        g.click('#bapp')
        with g.expect_download() as d:
            g.click('#dlg button:text-is("Salva una copia di tutto")')
        return open(d.value.path()).read()
    text=save(g);back=json.loads(text)
    ok('copia: due progetti, snapshot e Git',back['limeBackup']==1 and len(back['projects'])==2 and any(x['git'] and x['git']['repo']['HEAD'] and x['snaps'] for x in back['projects']))
    ok('copia senza token','SEGRETISSIMO' not in text and '"providers"' not in text)
    n=page();n.click('#bapp')
    with n.expect_file_chooser() as fc:
        n.click('#dlg button:text-is("Ripristina una copia")')
    fc.value.set_files(files=[{'name':'copia.json','mimeType':'application/json','buffer':text.encode()}]);n.wait_for_selector('#toasts >> text=Ripristinati 2 progetti',timeout=15000)
    s=S(n);names=sorted([s['project']['name']]+[x['name'] for x in s['projects'].values()]);ok('ripristino aggiunge senza cancellare',len(names)==3 and s['project']['name']=='Il mio progetto' and 'Secondo' in names)
    pid=[k for k,v in s['projects'].items() if v['data'].get('git')][0];n.select_option('#project',pid);n.wait_for_timeout(500)
    ok('file ripristinati','// secondo' in S(n)['files']['main.js'] and all(not a['on'] for a in S(n)['autos']))
    n.click('#views button:text-is("Git")');n.wait_for_selector('#side >> text=Secondo commit');ok('cronologia Git ripristinata',n.locator('#side >> text=Primo commit').count()==1 and n.locator('#side >> text=Nessuna modifica').count()==1)
    n.click('#views button:text-is("Snapshot")');n.click('#side button:has-text("Ripristina") >> nth=0');n.click('#dlg button:text-is("Conferma")');n.wait_for_timeout(500);ok('snapshot ripristinato si usa','// secondo' in S(n)['files']['main.js'])
    n.click('#bapp');n.locator('#dlg input[type=file]').set_input_files(files=[{'name':'r.json','mimeType':'application/json','buffer':b'{"limeBackup":1,"projects":"x"}'}]);n.wait_for_selector('#toasts >> text=Ripristino non riuscito');ok('copia rovinata: nessun danno',len(S(n)['projects'])==2)
    g.click('#views button:text-is("Explorer")');g.evaluate("(()=>{const d=JSON.parse(localStorage.lime);d.files['chiave.js']='const k=\"ghp_'+'a'.repeat(36)+'\"';localStorage.lime=JSON.stringify(d)})()");load(g);g.click('#bapp');g.click('#dlg button:text-is("Salva una copia di tutto")')
    g.wait_for_selector('#dlg >> text=sembra esserci una chiave');ok('avvisa se nei file c’è una chiave','chiave.js' in g.inner_text('#dlg'))
    ok('nessun errore di LIME',not E)
finally:srv.kill()
