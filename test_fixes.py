# Correzioni: confronto su file grandi, snapshot senza riempire la memoria, Esegui a più file, Invio e Rinomina.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8794','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
IDB="""id=>new Promise(ok=>{const r=indexedDB.open('lime-snapshots');r.onsuccess=()=>{const q=r.result.transaction('files').objectStore('files').get(id);q.onsuccess=()=>{ok(q.result||null);r.result.close()}}})"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[]
    def page(files,active,extra={}):
        c=b.new_context(viewport={'width':1300,'height':850},service_workers='block');c.route('https://fonts.*/**',lambda r:r.abort());g=c.new_page()
        g.on('pageerror',lambda e:None if 'Service worker is disabled' in str(e) else E.append(str(e)))  # causato da service_workers='block'
        g.goto('http://localhost:8794/');g.wait_for_selector('#views')
        g.evaluate("([f,a,x])=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:[a],active:a,snaps:[]},x);localStorage.lime=JSON.stringify(d)}",[files,active,extra]);load(g);return g
    def load(g):
        g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda g:json.loads(g.evaluate('localStorage.lime'))
    def out(g,tab='Console'):
        g.click(f'#btabs button:text-is("{tab}")');return g.inner_text('#out')
    def run(g):
        g.click('#brun');g.wait_for_timeout(1300);return out(g)

    # 1. Confronto in Git su un file di 3000 righe
    big='\n'.join(f'const v{i}={i};' for i in range(3000))+'\n'
    g=page({'grande.js':big},'grande.js');g.click('#views button:text-is("Git")');g.click('#side button:text-is("Inizializza Git")');g.fill('#dlg [aria-label="Nome"]','Prova');g.click('#dlg button:text-is("Continua")');g.wait_for_selector('#side >> text=Primo commit')
    g.evaluate("f=>{const d=JSON.parse(localStorage.lime);d.files['grande.js']=f;localStorage.lime=JSON.stringify(d)}",big.replace('const v1500=1500;','const v1500="CAMBIATA";'));load(g)
    g.click('#views button:text-is("Git")');g.click('#side button:has-text("~ grande.js")')
    ok('git mostra la riga tolta e quella nuova',g.locator('#dlg pre.del').count()==1 and 'CAMBIATA' in g.inner_text('#dlg pre.add') and g.locator('#dlg pre').count()<20)
    ok('dice quante righe sono cambiate','2 righe cambiate' in g.inner_text('#dlg'))

    # 2. Snapshot: vecchi conservati, memoria che non si riempie
    old=[{'label':'vecchio '+str(i),'time':'ieri','files':{'f0.js':'// vecchio '+str(i)}} for i in range(3)]
    files={f'f{i}.js':'// riga di codice qualsiasi\n'*1500 for i in range(10)}
    g=page(files,'f0.js',{'snaps':old});g.wait_for_function("JSON.parse(localStorage.lime).snaps.every(s=>s.snap&&!s.files)")
    s=S(g);ok('vecchi snapshot spostati, nessuno perso',[x['label'] for x in s['snaps']]==['vecchio 0','vecchio 1','vecchio 2'] and g.evaluate(IDB,s['snaps'][2]['snap'])=={'f0.js':'// vecchio 2'})
    g.click('#views button:text-is("Snapshot")')
    for i in range(16):
        g.click('#side button:text-is("Crea snapshot")');g.wait_for_timeout(60)
    g.wait_for_function("JSON.parse(localStorage.lime).snaps.every(s=>!s.files)")
    s=S(g);ok('15 snapshot grandi salvati',len(s['snaps'])==15 and len(g.evaluate('localStorage.lime'))<600000)
    ok('nessun avviso di memoria','non restano salvate' not in out(g) and g.evaluate(IDB,s['snaps'][14]['snap'])['f0.js']==files['f0.js'])
    g.click('#ed .view-lines');g.keyboard.press('Control+End');g.keyboard.type('// ancora salvato');g.wait_for_timeout(300);ok('le modifiche si salvano','ancora salvato' in S(g)['files']['f0.js'])
    load(g);g.click('#views button:text-is("Snapshot")');ok('restano dopo il riavvio',g.locator('#side button:has-text("Ripristina")').count()==15)
    g.click('#side button:has-text("Ripristina") >> nth=0');g.click('#dlg button:text-is("Conferma")');g.wait_for_function("!JSON.parse(localStorage.lime).files['f0.js'].includes('ancora salvato')");ok('ripristino funziona',True)

    # 2b. Senza IndexedDB e con memoria quasi piena: i file si salvano lo stesso
    c=b.new_context(service_workers='block');c.route('https://fonts.*/**',lambda r:r.abort());c.add_init_script("indexedDB.open=()=>{throw new Error('no')}");g=c.new_page();g.goto('http://localhost:8794/');g.wait_for_selector('#views')
    g.evaluate("f=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:['f0.js'],active:'f0.js',snaps:[]});localStorage.lime=JSON.stringify(d)}",files);load(g);g.click('#views button:text-is("Snapshot")')
    for i in range(14):
        g.click('#side button:text-is("Crea snapshot")');g.wait_for_timeout(60)
    kept=len([x for x in S(g)['snaps'] if 'files' in x])
    g.click('#ed .view-lines');g.keyboard.press('Control+End');g.keyboard.type('// salvato comunque');g.wait_for_timeout(2000)
    ok('senza spazio i file si salvano','salvato comunque' in S(g)['files']['f0.js'])
    ok('gli snapshot già salvati non si tolgono',0<kept<14 and len([x for x in S(g)['snaps'] if 'files' in x])==kept)
    ok('e lo dice','Spazio del browser quasi pieno' in out(g))

    # 3 e 5. Esegui con più file
    mod={'index.html':'<!doctype html>\n<p id="x">no</p>\n<script type="module" src="main.js"></script>\n','main.js':"import {s} from './lib/util.js';\nimport d from './dati.json' with {type:'json'};\nconst t=\"from './finto.js'\";\nconsole.log('risultato',s,d.n,t)\n",'lib/util.js':"import {k} from '../cost.js';\nexport const s=k+1\n",'cost.js':'export const k=4\n','dati.json':'{"n":7}','solo.js':"console.log('file singolo')\n"}
    g=page(mod,'main.js');t=run(g);ok('moduli collegati tra cartelle',"risultato 5 7 from './finto.js'" in t)
    ok('nessun errore','errori' not in t)
    g.click('#side button:text-is("solo.js")');t=run(g);ok('avvisa che il file aperto non fa parte della pagina','Comandi > Esegui il file aperto' in t)
    g.keyboard.press('Control+k');g.keyboard.type('esegui il file aperto');g.keyboard.press('Enter');g.wait_for_timeout(1300);ok('si può eseguire solo il file aperto','file singolo' in out(g))
    for label,tag in (('defer','<script defer src="./main.js"></script>\n<p id="p">ok</p>'),('async','<script async src="main.js"></script>'),('normale','<script src="main.js"></script>')):
        g=page({'index.html':tag,'main.js':"console.log('PARTITO')\n"},'index.html');ok('pagina con script '+label,'PARTITO' in run(g))
    g=page({'index.html':'<script defer src="main.js"></script>\n<p id="p">pronto</p>','main.js':"console.log(document.getElementById('p').textContent)\n"},'index.html');ok('defer aspetta la pagina','pronto' in run(g))
    g=page({'index.html':'<script type="module">\nimport {a} from "./a.js";\nconsole.log("in pagina",a)\n</script>','a.js':'export const a=3\n'},'index.html');ok('import scritto nella pagina','in pagina 3' in run(g))
    g=page({'a.js':"import {b} from './b.js';\nconsole.log('da js',b)\n",'b.js':'export const b=2\n'},'a.js');ok('file .js con import','da js 2' in run(g))
    g=page({'a.js':"import './manca.js';\nconsole.log(1)\n"},'a.js');run(g);ok('import mancante spiegato','non trovo il file “./manca.js”' in out(g,'Problemi'))
    g=page({'a.js':"import './b.js';\n",'b.js':'export const x=1\nnonEsiste()\n'},'a.js');run(g);ok('errore dentro un modulo visibile','nonEsiste' in out(g,'Problemi'))

    # 4. Invio in Nuovo file
    g=page({'main.js':'1\n'},'main.js');g.click('#side button:text-is("Nuovo file")');g.keyboard.type('nuovo.js');g.keyboard.press('Enter')
    ok('Invio crea il file',g.locator('#dlg[open]').count()==0 and 'nuovo.js' in S(g)['files'])
    # 6. Rinomina
    g.click('#side button[aria-label="Rinomina main.js"]');g.keyboard.type('primo');g.keyboard.press('Enter');g.wait_for_timeout(300)
    s=S(g);ok('rinominato, contenuto uguale',s['files'].get('primo.js')=='1\n' and 'main.js' not in s['files'] and 'main.js' not in s['open'])
    ok('snapshot prima di rinominare',s['snaps'][0]['label']=='Prima di rinominare main.js')
    g.click('#side button[aria-label="Rinomina primo.js"]');g.fill('#dlg input','nuovo.js');g.keyboard.press('Enter');ok('nome già usato: non sovrascrive',g.locator('#dlg[open]').count()==1 and S(g)['files']['primo.js']=='1\n')
    ok('nessun errore di LIME',not [x for x in E if 'manca.js' not in x and 'nonEsiste' not in x])  # quei due sono errori voluti del codice di prova
finally:srv.kill()
