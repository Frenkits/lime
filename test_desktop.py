# L'app desktop, avviata davvero (Electron). Non fa parte di "npm test": serve Electron.
# Uso: npm run test:desktop   (su Linux senza schermo: xvfb-run -a npm run test:desktop)
import subprocess,time,os,sys,json,shutil,tempfile,threading,http.server,urllib.request
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.abspath(__file__))
BIN=os.environ.get('LIME_APP') or subprocess.check_output(['node','-p','require("electron")'],cwd=ROOT,text=True).strip()
ARGS=([] if os.environ.get('LIME_APP') else [ROOT])+['--remote-debugging-port=8824']+(['--no-sandbox'] if hasattr(os,'geteuid') and os.geteuid()==0 else [])+os.environ.get('LIME_ARGS','').split()
data=tempfile.mkdtemp(prefix='lime-desktop-')
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
ORIGINS=[]
class Local(http.server.BaseHTTPRequestHandler):
    def do_GET(s):ORIGINS.append(s.headers.get('Origin'));s.send_response(200);s.send_header('Access-Control-Allow-Origin','*');s.end_headers();s.wfile.write(b'ciao')
    def log_message(s,*a):pass
local=http.server.ThreadingHTTPServer(('127.0.0.1',8825),Local);threading.Thread(target=local.serve_forever,daemon=True).start()
def start(p):
    proc=subprocess.Popen([BIN,*ARGS],env={**os.environ,'LIME_DATA':data},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for i in range(60):
        try:urllib.request.urlopen('http://127.0.0.1:8824/json/version');break
        except Exception:time.sleep(0.5)
    b=p.chromium.connect_over_cdp('http://127.0.0.1:8824')
    for i in range(60):
        pages=[x for c in b.contexts for x in c.pages if x.url.startswith('app://')]
        if pages:break
        time.sleep(0.5)
    g=pages[0];g.wait_for_selector('#ed.mon .view-lines',timeout=60000);g.wait_for_timeout(800)
    return proc,b,g
proc=None
try:
  with sync_playwright() as p:
    E=[];proc,b,g=start(p);g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) or str(e)=='Canceled' else E.append(str(e)))
    ok('si apre dai file dell’app, con l’editor completo',g.url=='app://lime/' and g.evaluate("!!window.limeMonaco"))
    ok('nessun accesso diretto al sistema dalla pagina',g.evaluate("typeof require==='undefined'&&typeof process==='undefined'&&JSON.stringify(Object.keys(window.limeDesktop))==='[\"platform\",\"secrets\",\"folder\",\"terminal\"]'"))
    state=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    def term(c):g.click('#btabs button:has-text("Terminale")');g.fill('#cli',c);g.press('#cli','Enter')
    def make(name,text):
        term('touch '+name);g.wait_for_timeout(200);g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text]);g.wait_for_timeout(300)
    def tab(n):g.click(f'#btabs button:text-is("{n}")');return g.locator('#out').inner_text()
    def wait_out(text,where='Console'):
        tab(where);g.wait_for_function("t=>document.querySelector('#out').innerText.includes(t)",arg=text,timeout=60000);return g.locator('#out').inner_text()
    term('run main.js');wait_out('Totale: 5');ok('JavaScript',True)
    term('run index.html');g.wait_for_timeout(1500);ok('anteprima',g.frame_locator('#prev iframe').locator('h1').count()==1)

    make('m.py','nome = input("Nome? ")\nx = 40 + 2\nprint("ciao", nome, x)\n')
    term('run m.py');g.locator('dialog[open] input').wait_for(timeout=60000);g.fill('dialog input','Ada');g.press('dialog input','Enter');wait_out('ciao Ada 42');ok('Python con input()',True)
    g.wait_for_function("document.querySelector('#bstop').hidden",timeout=30000)
    g.click('#bdebug');g.wait_for_selector('#out .dbg-grid',timeout=60000);g.click('#out .dbg-bar button:text-is("Step Over")');g.locator('dialog[open] input').wait_for();g.fill('dialog input','Bo');g.press('dialog input','Enter')
    g.wait_for_function("document.querySelector('#out').innerText.includes(\"nome = 'Bo'\")",timeout=30000);ok('debugger Python: pausa, passo e variabili',True);g.click('#out .dbg-bar button:text-is("Ferma")')

    g.click('#views button:has-text("Git")');g.click('#side button:has-text("Inizializza Git")');g.fill('dialog input[aria-label="Nome"]','Prova');g.click('dialog button:has-text("Continua")')
    g.wait_for_selector('#side >> text=Primo commit',timeout=30000);ok('Git',True)
    g.click('#views button:has-text("Architecture Map")');g.click('.arch-cover button:text("Analyze Project")');g.wait_for_selector('.stat >> text=File',timeout=60000);ok('Architecture Map',True)
    g.click('#views button:has-text("Explorer")')

    # --- isolamento: il ponte esiste solo nella pagina di LIME ---
    make('spia.html','<script>let r="no";try{r=typeof window.limeDesktop}catch(e){r="errore"}let s="no";try{s=typeof parent.limeDesktop}catch(e){s="bloccato"}console.log("ponte",r,s);window.open("https://example.invalid");console.log("domanda",prompt("x"))</script>')
    
    # Electron annuncia prompt() come finestra di dialogo anche se non la mostra: la si ignora.
    def quiet(d):
        try:d.accept()
        except Exception:pass
    g.on('dialog',quiet);term('run spia.html');t=wait_out('ponte');ok('l’anteprima non ha il ponte verso il sistema','ponte undefined bloccato' in t)
    ok('prompt() nell’anteprima: avviso, senza errori',('non è disponibile' in t) or 'domanda' in t)
    make('spia.py','import js\ntry:\n    print("ponte", str(js.limeDesktop))\nexcept BaseException:\n    print("ponte assente")\ntry:\n    print("sopra", js.parent.limeDesktop)\nexcept BaseException:\n    print("sopra bloccato")\n')
    term('run spia.py');t=wait_out('sopra');ok('Python non ha il ponte',('ponte assente' in t or 'ponte None' in t or 'ponte undefined' in t) and 'sopra bloccato' in t)
    ok('window.open non apre finestre nell’app',len([x for c in b.contexts for x in c.pages])==1)
    ok('raggiunge un servizio sul proprio computer (come Ollama)',g.evaluate("fetch('http://127.0.0.1:8825/').then(r=>r.text(),e=>String(e))")=='ciao')
    ok('e si presenta come app://lime',ORIGINS[-1]=='app://lime')
    ok('non serve file fuori dall’app',g.evaluate("fetch('app://lime/..%2fpackage.json').then(r=>r.status)") in (403,404))

    # --- chiavi protette dal sistema ---
    status=g.evaluate("window.limeDesktop.secrets.status()");g.click('#bai');g.wait_for_selector('#aiview >> text=Chiavi API')
    if status['available']:
        g.click('#aiview button:text-is("Ricorda su questo computer")');g.wait_for_selector('#aiview >> text=Chiavi e token sono ricordati')
        g.evaluate("window.limeDesktop.secrets.save(JSON.stringify({prova:{key:'sk-segreto-di-prova',origin:'https://api.anthropic.com'}}))")
        raw=open(os.path.join(data,'chiavi.bin'),'rb').read();ok('sul disco le chiavi non sono in chiaro',b'sk-segreto' not in raw)
        ok('e si rileggono','sk-segreto-di-prova' in g.evaluate("window.limeDesktop.secrets.load()"))
    else:
        ok('senza portachiavi di sistema lo dice e non salva',g.locator('#aiview >> text=non c’è un portachiavi').count()==1)
        ok('e il salvataggio è rifiutato',g.evaluate("window.limeDesktop.secrets.save('x').then(()=>false,()=>true)") and not os.path.exists(os.path.join(data,'chiavi.bin')))
    g.click('#bai')

    # --- i progetti del browser arrivano con la copia di tutto ---
    web=subprocess.Popen([sys.executable,'-m','http.server','8826','-d',os.path.join(ROOT,'dist')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
    wb=p.chromium.launch(args=['--no-sandbox']);w=wb.new_context(accept_downloads=True).new_page();w.route('https://fonts.*/**',lambda r:r.abort());w.goto('http://localhost:8826/');w.wait_for_selector('#ed.mon .view-lines');w.wait_for_timeout(800)
    w.click('#bapp')
    with w.expect_download() as d:w.click('#dlg button:text-is("Salva una copia di tutto")')
    copy=os.path.join(data,'copia.json');d.value.save_as(copy);wb.close();web.kill()
    g.click('#bapp');ok('il menu App spiega come portare i progetti','Per portarli qui' in g.locator('#dlg').inner_text())
    before_n=g.locator('#project option').count()
    
    with g.expect_file_chooser() as fc:g.click('#dlg button:text-is("Ripristina una copia")')
    fc.value.set_files(copy);g.wait_for_function("n=>document.querySelectorAll('#project option').length>n",arg=before_n,timeout=30000);ok('il ripristino aggiunge il progetto del browser',True)

    # --- alla riapertura i dati ci sono ---
    g.screenshot(path=os.path.join(tempfile.gettempdir(),'lime-desktop.png'))
    g.wait_for_timeout(1500);before=sorted(state()['files'])
    g.evaluate("location.href='https://example.invalid/'");g.wait_for_timeout(800);ok('la finestra non lascia LIME',g.url=='app://lime/')
    b.close();proc.terminate();proc.wait(timeout=30);time.sleep(1)
    proc,b,g=start(p);ok('riaprendo l’app i file ci sono ancora',sorted(state()['files'])==before and 'm.py' in before)
    ok('nessun errore',not E)
    b.close()
finally:
    if proc and proc.poll() is None:proc.kill()
    local.shutdown();shutil.rmtree(data,ignore_errors=True)
