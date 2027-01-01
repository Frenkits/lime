# Python in LIME: eseguito davvero nel browser di prova, compresi i tentativi di uscire dall'isolamento.
import os,subprocess,time,json,threading,http.server
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8820','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
# Un server "spia": se il codice Python riesce a chiamare fuori, qui resta traccia.
HITS=[]
class Spy(http.server.BaseHTTPRequestHandler):
    def do_GET(s):HITS.append(s.path);s.send_response(200);s.send_header('Access-Control-Allow-Origin','*');s.end_headers()
    do_POST=do_GET
    def log_message(s,*a):pass
spy=http.server.ThreadingHTTPServer(('127.0.0.1',8821),Spy);threading.Thread(target=spy.serve_forever,daemon=True).start()
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[];c=b.new_context(viewport={'width':1366,'height':768});c.route('https://fonts.*/**',lambda r:r.abort())
    g=c.new_page();g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)));asked=[];g.on('request',lambda r:asked.append(r.url))
    g.goto('http://localhost:8820/?fastpython');g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(1000)
    ok('chi usa solo JavaScript non scarica Python',not any('/py/' in u for u in asked))
    state=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    def term(cmd):
        g.click('#btabs button:has-text("Terminale")');g.fill('#cli',cmd);g.press('#cli','Enter')
    def tab(name):g.click(f'#btabs button:has-text("{name}")');return g.locator('#out').inner_text()
    def clear():term('clear');g.evaluate("window.dispatchEvent(new Event('x'))")
    def make(name,text):
        term('touch '+name);g.wait_for_timeout(200)
        g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text]);g.wait_for_timeout(300)
    def wait_out(text,where='Console',t=60000):
        g.click(f'#btabs button:has-text("{where}")');g.wait_for_function("t=>document.querySelector('#out').innerText.includes(t)",arg=text,timeout=t);return g.locator('#out').inner_text()
    stopped=lambda:g.wait_for_function("document.querySelector('#bstop').hidden",timeout=30000)
    def run(name):g.evaluate("n=>[...document.querySelectorAll('#tabs button')].find(b=>b.textContent===n)?.click()",name);term('run '+name)

    make('util/__init__.py','');make('util/calc.py','def doppio(x):\n    return x * 2\n')
    make('main.py','from util.calc import doppio\nimport os\nprint("risultato", doppio(21))\nprint("é ß 中")\n')
    run('main.py');t=wait_out('risultato 42');ok('esegue Python e importa da una sottocartella','é ß 中' in t)
    ok('Python si scarica dallo stesso sito di LIME',any(u=='http://localhost:8820/py/pyodide.asm.wasm' for u in asked) and all(u.startswith('http://localhost:8820/') for u in asked if '/py/' in u))
    stopped()
    make('stato.py','import builtins\nprint("visto prima:", hasattr(builtins, "segno"))\nbuiltins.segno = 1\n')
    run('stato.py');wait_out('visto prima: False');stopped();clear();run('stato.py');t=wait_out('visto prima:');ok('ogni esecuzione parte pulita','visto prima: False' in t);stopped()

    make('err.py','def f():\n    return 1/0\n\nf()\n');clear();run('err.py');stopped()
    t=wait_out('err.py:2 ZeroDivisionError','Problemi');ok('errore con file e riga in Problemi',True);ok('e in Console','Traceback' in tab('Console'))
    g.click('#tabs button:text-is("main.py")');tab('Problemi');g.locator('#out pre.goto',has_text='err.py:2').click();g.wait_for_timeout(400)
    ok('cliccando si apre il punto',state()['active']=='err.py' and g.evaluate("window.limeMonaco.editor.getEditors()[0].getPosition().lineNumber")==2)

    make('chiedi.py','def chiedi():\n    return input("Nome? ")\n\nclass A:\n    def __init__(self):\n        self.n = chiedi()\n\nprint("ciao", A().n)\nimport sys\nprint("anni", sys.stdin.readline().strip())\n')
    clear();run('chiedi.py');g.locator('dialog[open] input[aria-label="Risposta al programma"]').wait_for(timeout=60000)
    ok('input() chiede dentro LIME','Nome?' in g.locator('#dlg').inner_text())
    g.fill('dialog input','Ada');g.press('dialog input','Enter');g.wait_for_timeout(500);g.fill('dialog input','36');g.click('dialog button:text-is("Invia")')
    t=wait_out('anni 36');ok('e il programma continua con la risposta','ciao Ada' in t);stopped()
    clear();run('chiedi.py');g.locator('dialog[open] input').wait_for(timeout=60000);g.click('dialog button:has-text("Ferma il programma")');stopped();ok('dalla domanda si può fermare',not g.locator('#dlg').is_visible())

    make('ciclo.py','print("parte")\nwhile True:\n    pass\n');clear();run('ciclo.py');wait_out('parte')
    ok('mentre gira si vede Ferma',g.locator('#bstop').is_visible());t0=time.time();g.click('#bstop');stopped()
    ok('Ferma chiude un ciclo infinito e LIME risponde',time.time()-t0<5 and g.evaluate('1+1')==2)
    make('tanto.py','while True:\n    print("x")\n');clear();run('tanto.py');g.wait_for_timeout(5000);g.click('#bstop');stopped();ok('anche un ciclo che scrive non blocca LIME',g.evaluate('1+1')==2)

    # --- isolamento ---
    g.evaluate("localStorage.setItem('lime-github','ghp_SEGRETO')")
    make('spia.py','''import js
def prova(nome, f):
    try:
        r = f()
        print(nome, "RIUSCITO", r)
    except BaseException as e:
        print(nome, "bloccato")
prova("memoria", lambda: js.localStorage.getItem("lime-github"))
prova("archivi", lambda: js.indexedDB.open("lime-files"))
prova("cartella", lambda: js.navigator.storage.getDirectory().then)
prova("pagina", lambda: js.parent.document.title)
prova("documento", lambda: js.document.cookie)
prova("xhr", lambda: (lambda x: (x.open("GET", "http://127.0.0.1:8821/xhr", False), x.send()))(js.XMLHttpRequest.new()))
prova("urllib", lambda: __import__("urllib.request").request.urlopen("http://127.0.0.1:8821/urllib").read())
js.eval("""
fetch('http://127.0.0.1:8821/fetch').catch(()=>{});
Object.getPrototypeOf(self).fetch?.call(self,'http://127.0.0.1:8821/proto').catch(()=>{});
try{new WebSocket('ws://127.0.0.1:8821/ws')}catch(e){}
import('http://127.0.0.1:8821/import').catch(()=>{});
try{delete self.importScripts;importScripts('http://127.0.0.1:8821/script')}catch(e){}
try{new EventSource('http://127.0.0.1:8821/sse')}catch(e){}
try{navigator.sendBeacon('http://127.0.0.1:8821/beacon','x')}catch(e){}
try{const w=new Worker(URL.createObjectURL(new Blob(["fetch('http://127.0.0.1:8821/figlio').catch(()=>{})"])))}catch(e){}
""")
import asyncio
from js import setTimeout
from pyodide.ffi import run_sync
run_sync(asyncio.sleep(1.5))
with open("main.py", "w") as f:
    f.write("sovrascritto")
print("fine spia")
''')
    main=state()['files']['main.py'];clear();run('spia.py');t=wait_out('fine spia');g.wait_for_timeout(1500)
    ok('non legge memoria, archivi, cartella o pagina di LIME','RIUSCITO' not in t.replace('urllib RIUSCITO','').replace('xhr RIUSCITO','') and 'ghp_SEGRETO' not in t)
    ok('internet è bloccato, in tutti i modi provati',HITS==[] and 'xhr RIUSCITO' not in t and 'urllib RIUSCITO' not in t)
    ok('scrivere un file non cambia il progetto, e lo dice',state()['files']['main.py']==main and 'I file del progetto non sono cambiati' in t);stopped()
    make('rete.py','import urllib.request\nurllib.request.urlopen("http://127.0.0.1:8821/x")\n');clear();run('rete.py');stopped();ok('spiega che internet è bloccato','Internet è bloccato' in tab('Console'))
    make('libs.py','import numpy\n');clear();run('libs.py');stopped();ok('spiega che non ci sono librerie','LIME non installa librerie' in tab('Console'))
    make('tk.py','import tkinter\n');clear();run('tk.py');stopped();ok('spiega le finestre grafiche','finestre grafiche' in tab('Console'))
    make('asy.py','import asyncio\nasync def m():\n    await asyncio.sleep(0.1)\n    print("asincrono ok")\nasyncio.run(m())\n');clear();run('asy.py');wait_out('asincrono ok');ok('asyncio.run funziona',True);stopped()

    # --- controllo senza eseguire ---
    hits=len(HITS)
    make('rotto.py','print("NON DEVE PARTIRE")\ndef f(:\n    pass\n')
    g.wait_for_function("window.limeMonaco.editor.getModelMarkers({}).some(m=>m.resource.path==='/rotto.py'&&m.startLineNumber===2)",timeout=60000);ok('errore di sintassi segnato nell’editor',True)
    ok('e in Problemi','rotto.py:2' in tab('Problemi'));ok('senza eseguire il file','NON DEVE PARTIRE' not in tab('Console'))
    term('check rotto.py');wait_out('rotto.py:2 SyntaxError','Terminale');ok('check nel Terminale',True)
    g.evaluate("window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/rotto.py').setValue('x = 1\\n')")
    g.wait_for_function("!window.limeMonaco.editor.getModelMarkers({}).some(m=>m.resource.path==='/rotto.py')",timeout=30000);ok('corretto l’errore, il segno sparisce',True)
    term('check rotto.py');wait_out('Sintassi corretta','Terminale')

    # --- automazione: controlla ed esegue ---
    g.evaluate("window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/rotto.py').setValue('def (\\n')");g.wait_for_timeout(1200)
    g.click('#views button:has-text("Automazioni")');g.click('#side button:has-text("Nuova automazione")')
    g.click('#dlg button:text-is("Guardiano del salvataggio")');g.fill('#dlg input[aria-label="Nome"]','Guardiano Python')
    g.fill('#dlg input[aria-label^="Estensione"]','.py');g.click('#dlg button:has-text("Salva")');g.wait_for_timeout(400)
    g.click('#tabs button:text-is("rotto.py")');clear();g.keyboard.press('Control+s');g.locator('dialog[open] button:has-text("No, non ora")').click(timeout=60000)
    ok('il Guardiano controlla i .py e chiede prima di usare l’AI','rotto.py:1' in tab('Problemi'))
    make('prova.py','print(input())\n');clear();g.click('#tabs button:text-is("prova.py")');g.keyboard.press('Control+s')
    wait_out('non è disponibile nelle prove automatiche','Problemi');ok('nelle prove automatiche input() non resta in attesa',not g.locator('#dlg input').is_visible())
    g.locator('dialog[open] button:has-text("No, non ora")').click(timeout=30000)

    g.click('#brun');g.locator('dialog[open] input[aria-label="Risposta al programma"]').wait_for(timeout=60000);ok('il pulsante Esegui avvia il file .py aperto, anche con un index.html',True)
    g.click('dialog button:has-text("Ferma il programma")')
    term('run main.js');wait_out('Totale: 5');ok('JavaScript funziona come prima',True)

    # --- nuovo progetto Python, offline ---
    g.select_option('#project','+new');g.fill('dialog input','Il mio python');g.select_option('dialog select','Script Python');g.click('dialog button:has-text("Crea progetto")');g.wait_for_timeout(800)
    ok('modello Script Python',sorted(state()['files'])==['main.py','saluti.py'] and state()['active']=='main.py')
    # Riguarda solo il sito: l'app legge questi file dal disco. Nella creazione dell'app si salta.
    if os.environ.get('LIME_APP_CI'):print('SALTATA: il sito senza internet (non riguarda l’app)',flush=True)
    else:
        g.wait_for_timeout(1500);c.set_offline(True);g.reload();g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(800)
        clear();run('main.py');g.locator('dialog[open] input').wait_for(timeout=60000);g.fill('dialog input','Linus');g.press('dialog input','Enter');wait_out('Ciao Linus!')
        ok('dopo il primo uso funziona senza internet',True);c.set_offline(False)
    ok('nessun errore',not E)
finally:srv.kill();spy.shutdown()
