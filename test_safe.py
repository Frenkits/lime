# Esecuzione sicura e avvisi: cicli infiniti, Ferma, Guardiano, avvisi visibili, proposta AI conservata, frecce nel Terminale.
# Usa il Chromium completo (channel='chromium'): è quello che, come Chrome, separa il riquadro dei programmi.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8802','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chromium');E=[]
    def page(files,active,extra={},init=None):
        c=b.new_context(viewport={'width':1300,'height':850});c.route('https://fonts.*/**',lambda r:r.abort())
        if init:c.add_init_script(init)
        g=c.new_page();g.on('pageerror',lambda e:E.append(str(e)))
        g.goto('http://localhost:8802/');g.wait_for_selector('#views')
        g.evaluate("([f,a,x])=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:[a],active:a,snaps:[]},x);localStorage.lime=JSON.stringify(d)}",[files,active,extra]);load(g);return g
    def load(g):
        g.reload();g.wait_for_selector('#views button');g.wait_for_timeout(700)
    S=lambda g:json.loads(g.evaluate('localStorage.lime'))
    def out(g,tab='Console'):
        g.click(f'#btabs button:text-is("{tab}")',timeout=5000);return g.inner_text('#out')
    def run(g,wait=1500):
        g.click('#brun');g.wait_for_timeout(wait);return out(g)

    # 2 e 3. Cicli infiniti e Ferma
    for label,files,active in (('file .js',{'main.js':'console.log("via");\nwhile(true){}\n'},'main.js'),
        ('.js con import',{'main.js':"import {a} from './a.js';\nconsole.log('via',a);\nwhile(true){}\n",'a.js':'export const a=1\n'},'main.js'),
        ('pagina',{'index.html':'<script src="main.js"></script>\n','main.js':'while(true){}\n'},'index.html'),
        ('ciclo che scrive',{'main.js':'let i=0;while(true){console.log(i++)}\n'},'main.js')):
        g=page(files,active);ok(label+': Ferma nascosto prima',g.locator('#bstop').is_hidden());run(g)
        ok(label+': LIME risponde',out(g,'Terminale') is not None and g.locator('#bstop').is_visible())
        g.click('#bstop',timeout=5000);ok(label+': fermato',g.locator('#bstop').is_hidden() and g.locator('#prev iframe').count()==0 and 'Programma fermato' in out(g))
        g.evaluate("localStorage.lime=localStorage.lime");g.click('#views button:text-is("Explorer")')
        g.click('#side button:text-is("Nuovo file")');g.keyboard.type('dopo.js');g.keyboard.press('Enter');g.click('#ed .view-lines');g.keyboard.type('console.log("dopo ferma")')
        g.keyboard.press('Control+k');g.keyboard.type('esegui il file aperto');g.keyboard.press('Enter');g.wait_for_timeout(1500);ok(label+': il programma successivo parte','dopo ferma' in out(g))
    g=page({'main.js':"let i=0;setInterval(()=>console.log('tic',++i),100)\n"},'main.js');run(g,800);g.click('#bstop');n=out(g).count('tic');g.wait_for_timeout(800);ok('setInterval fermato',out(g).count('tic')==n)
    g=page({'main.js':"const name='x', P=2;\nconsole.log(name,P, typeof process)\nnonEsiste()\n"},'main.js');t=run(g);ok('Worker: output',"x 2 undefined" in t);ok('Worker: errori','nonEsiste' in out(g,'Problemi'))
    g=page({'main.js':"console.log(typeof indexedDB, self.origin)\n"},'main.js');ok('Worker isolato dai dati di LIME','null' in run(g))
    g=page({'main.js':"const x=;\n"},'main.js');run(g);ok('errore di sintassi visibile','SyntaxError' in out(g,'Problemi'))

    # 1. Guardiano
    site={'index.html':'<p id="t"></p>\n<script src="main.js"></script>\n','main.js':"document.getElementById('t').textContent='ciao';\nconsole.log('ok pagina')\n"}
    g=page(site,'main.js');g.click('#bsave');g.wait_for_timeout(1500)
    ok('prova la pagina: nessun errore falso',g.locator('#dlg[open]').count()==0 and 'eseguito index.html (la pagina che usa main.js)' in out(g) and 'Cannot' not in out(g,'Problemi'))
    g.wait_for_timeout(3500);ok('la prova si chiude da sola',g.locator('#prev iframe').count()==0 and g.locator('#bstop').is_hidden())
    g=page({'main.js':'nonEsiste()\n'},'main.js');g.click('#bsave');g.wait_for_selector('#dlg >> text=vuole chiedere all’AI',timeout=6000)
    ok('chiede prima di usare l’AI','nonEsiste' in g.inner_text('#dlg'));g.click('#dlg button:text-is("No, non ora")');g.wait_for_timeout(500)
    ok('rifiutando non parte nessuna richiesta','AI non chiamata' in out(g) and 'Richiesta:' not in out(g,'Attività AI'))
    g.click('#bsave');g.wait_for_selector('#dlg >> text=vuole chiedere',timeout=6000);g.click('#dlg button:text-is("Chiedi all’AI")');g.wait_for_timeout(500);ok('accettando parte','Richiesta:' in out(g,'Attività AI'))
    g=page({'main.js':'while(true){}\n'},'main.js');g.click('#bsave');g.wait_for_timeout(5500);ok('ciclo infinito al salvataggio: LIME risponde e la prova si chiude',g.locator('#prev iframe').count()==0 and out(g,'Terminale') is not None)

    # 4. Avvisi da qualsiasi scheda
    g=page({'main.js':'1\n'},'main.js');out(g,'Terminale');g.click('#bapp');g.locator('#dlg input[type=file]').set_input_files(files=[{'name':'x.json','mimeType':'application/json','buffer':b'rotto'}]);g.wait_for_selector('#toasts >> text=File non valido')
    ok('avviso visibile dalla scheda Terminale',g.locator('#toasts').is_visible());g.click('#toasts [aria-label="Chiudi avviso"]');ok('si chiude',g.locator('#toasts').is_hidden())

    # 5. Proposta AI conservata
    mock="window.claude={use:async()=>async()=>({text:JSON.stringify({note:'ok',files:[{name:'ai.js',content:'1'}]})})}"
    g=page({'main.js':'1\n'},'main.js',init=mock)
    g.keyboard.press('Control+k');g.keyboard.type('crea ai.js');g.keyboard.press('Enter');g.wait_for_selector('#out >> text=Applica modifiche')
    load(g);ok('avvisa dopo il riavvio',g.locator('#toasts >> text=proposta').count()==1);out(g,'Attività AI');ok('proposta ancora lì, file intatti',g.locator('#out >> text=Applica modifiche').count()==1 and 'ai.js' not in S(g)['files'])
    g.click('text=Applica modifiche');ok('si applica dopo il riavvio',S(g)['files']['ai.js']=='1' and 'proposal' not in S(g))

    # 6. Frecce nel Terminale
    g=page({'main.js':'1\n'},'main.js');out(g,'Terminale')
    for cmd in ('ls','help'):
        g.fill('#cli',cmd);g.press('#cli','Enter')
    def key(k):
        g.press('#cli',k);return g.input_value('#cli')
    ok('freccia su',[key('ArrowUp'),key('ArrowUp'),key('ArrowUp')]==['help','ls','ls']);ok('freccia giù',[key('ArrowDown'),key('ArrowDown')]==['help',''])
    load(g);out(g,'Terminale');ok('ricordati dopo il riavvio',key('ArrowUp')=='help')
    ok('nessun errore di LIME',not [x for x in E if 'nonEsiste' not in x and 'Unexpected token' not in x])
finally:srv.kill()
