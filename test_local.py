# Terminale Locale nell'app desktop: comandi e processi veri; solo le finestre di conferma sono simulate.
# Uso: xvfb-run -a python3 test_local.py   (dopo npm run build)
import subprocess,time,os,sys,json,shutil,tempfile,urllib.request
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.abspath(__file__))
BIN=subprocess.check_output(['node','-p','require("electron")'],cwd=ROOT,text=True).strip()
ARGS=[os.path.join(ROOT,'tests','electron-dialogs.cjs'),'--remote-debugging-port=8827']+(['--no-sandbox'] if hasattr(os,'geteuid') and os.geteuid()==0 else [])
base=tempfile.mkdtemp(prefix='lime-local-');data=os.path.join(base,'dati');work=os.path.join(base,'progetto');os.makedirs(os.path.join(work,'sotto'));D=os.path.join(base,'dialoghi.json')
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
def script(answers=None,folder=work,reset=False):
    s={'answers':[],'seen':[]} if reset or not os.path.exists(D) else json.load(open(D))
    s['answers']=answers or [];s['folder']=folder;json.dump(s,open(D,'w'))
seen=lambda:json.load(open(D))['seen']
def alive(marker):
    return [l for l in subprocess.run(['ps','-eo','pid,args'],capture_output=True,text=True).stdout.splitlines() if marker in l and 'ps -eo' not in l]
def start(p):
    proc=subprocess.Popen([BIN,*ARGS],env={**os.environ,'LIME_DATA':data,'LIME_DIALOGS':D},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for i in range(60):
        try:urllib.request.urlopen('http://127.0.0.1:8827/json/version');break
        except Exception:time.sleep(0.5)
    b=p.chromium.connect_over_cdp('http://127.0.0.1:8827')
    for i in range(60):
        pages=[x for c in b.contexts for x in c.pages if x.url.startswith('app://')]
        if pages:break
        time.sleep(0.5)
    g=pages[0];g.wait_for_selector('#ed.mon .view-lines',timeout=60000);g.wait_for_timeout(800)
    return proc,b,g
proc=None
try:
  with sync_playwright() as p:
    script(reset=True);E=[];proc,b,g=start(p);g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) or str(e)=='Canceled' else E.append(str(e)))
    out=lambda:g.locator('.loc-out').inner_text()
    def tab():g.click('#btabs button:text-is("Locale")')
    def cmd(c,answer=None):
        if answer is not None:script([answer])
        g.fill('.loc-in',c);g.press('.loc-in','Enter');g.wait_for_timeout(300)
    def wait(text,t=30000):g.wait_for_function("t=>document.querySelector('.loc-out')?.innerText.includes(t)",arg=text,timeout=t)
    def clear():g.fill('.loc-in','clear');g.press('.loc-in','Enter');g.wait_for_timeout(200)
    def done(n=1):g.wait_for_function("n=>(document.querySelector('.loc-out').innerText.match(/\\[finito/g)||[]).length>=n",arg=n,timeout=60000)
    tab();g.wait_for_selector('.loc >> text=Terminale Locale spento');ok('spento finché non lo attivi',g.locator('.loc-in').count()==0)
    ok('da spento non esegue nulla, nemmeno chiamandolo dalla pagina',g.evaluate("limeDesktop.terminal.run(1,'echo x').then(()=>false,()=>true)"))
    script([0]);g.click('.loc button:text-is("Attiva il Terminale Locale")');g.wait_for_timeout(500)
    ok('l’avviso sui rischi si può rifiutare',g.locator('.loc-in').count()==0 and 'cancellare file' in seen()[-1]['detail'] and seen()[-1]['defaultId']==0)
    script([1]);g.click('.loc button:text-is("Attiva il Terminale Locale")');g.wait_for_selector('.loc-in')
    ok('attivato, con la cartella scelta da me',work in g.locator('.loc-dir').inner_text())

    # --- autorizzazioni ---
    cmd('echo no > annullato.txt',0);ok('annullando la conferma non parte niente',not os.path.exists(os.path.join(work,'annullato.txt')) and 'Annullato' in out())
    ok('la conferma mostra comando e cartella, con Annulla predefinito',seen()[-1]['detail']=='echo no > annullato.txt\n\nCartella: '+work and seen()[-1]['defaultId']==0)
    clear();cmd('echo ciao-vero > creato.txt && cat creato.txt',1);wait('ciao-vero\n');done();ok('esegue davvero sul computer',open(os.path.join(work,'creato.txt')).read().strip()=='ciao-vero')
    n=len(seen());clear();cmd('echo una',1);done();cmd('echo una',0);ok('“Esegui una volta” richiede di nuovo la conferma',len(seen())==n+2)
    n=len(seen());clear();cmd('echo sempre',2);done();cmd('echo sempre');done(2);ok('consentito per la sessione: non chiede più',len(seen())==n+1)
    cmd('echo sempre ',None);done(3);cmd('echo sempre; echo altro',0);ok('ma solo quel comando preciso',len(seen())==n+2 and 'altro\n[' not in out())
    g.click('.loc button:text-is("Permessi (1)")');g.click('.loc button:text-is("Revoca")');g.wait_for_selector('.loc >> text=Nessun comando consentito');clear();cmd('echo sempre',0);ok('il permesso si revoca',len(seen())==n+3)
    for bad in ['echo a\u202eb','echo a\u200bb']:
        clear();cmd(bad);wait('caratteri invisibili')
    ok('i caratteri invisibili sono rifiutati senza chiedere',len(seen())==n+3)

    # --- cartella di lavoro ---
    clear();cmd('cd sotto');ok('cd si sposta nella sottocartella',g.locator('.loc-dir').inner_text()==os.path.join(work,'sotto'))
    cmd('pwd',1);done();ok('e i comandi partono da lì',os.path.join(work,'sotto')+'\n' in out())
    cmd('cd ../..');wait('fuori dalla cartella di lavoro');ok('cd non esce dalla cartella scelta',True);cmd('cd');ok('cd da solo torna alla radice',g.locator('.loc-dir').inner_text()==work)

    # --- risposte, errori, strumenti ---
    clear();cmd("""node -e "process.stdout.write('Come ti chiami? ');process.stdin.once('data',d=>{console.log('ciao '+String(d).trim());process.exit()})" """,1);wait('Come ti chiami?');cmd('Ada');wait('ciao Ada');ok('un programma che chiede una risposta (node)',True);done()
    clear();cmd("""python3 -c "print('piton', input('Numero? '))" """,1);wait('Numero?');cmd('7');wait('piton 7');ok('e python con input()',True);done()
    clear();cmd('programma-che-non-esiste',1);wait('non è installato o non è nel PATH');ok('uno strumento mancante viene detto chiaramente',True)
    clear();cmd("""printf '\\033[31mrosso\\033[0m\\n10%%\\r90%%\\nfine\\n'; echo '<img src=x onerror=alert(1)>'""",1);done()
    ok('colori e barre di avanzamento puliti, HTML mostrato come testo',('rosso\n90%\nfine\n<img src=x onerror=alert(1)>' in out()) and g.locator('.loc img').count()==0)
    clear();cmd('npm init -y',1);done();ok('npm crea il progetto',os.path.exists(os.path.join(work,'package.json')))
    j=json.load(open(os.path.join(work,'package.json')));j['scripts']={'build':"node -e \"require('fs').writeFileSync('fatto.txt','build')\""};json.dump(j,open(os.path.join(work,'package.json'),'w'))
    clear();cmd('npm run build',1);done();ok('npm run build esegue lo script',open(os.path.join(work,'fatto.txt')).read()=='build')
    clear();cmd('git init && git status',1);done();ok('usa il git del computer',os.path.isdir(os.path.join(work,'.git')))
    g.click('.loc button:text-is("Strumenti")');g.wait_for_selector('.loc >> text=✓ git',timeout=60000);t=g.locator('.loc').inner_text();ok('elenco degli strumenti con la versione',all('✓ '+x+':' in t for x in ['node','npm','git','python3']));g.click('.loc button:text-is("Strumenti")')
    big="""node -e "for(let i=0;i<200000;i++)console.log('riga '+i)" """;clear();cmd(big,1);done();ok('un programma che scrive moltissimo non blocca la finestra',g.evaluate('1+1')==2 and len(out())<=200100)

    # --- più terminali e processi ---
    clear();cmd('sleep 301',1);g.click('.loc button[aria-label="Nuovo terminale"]');cmd('sleep 302 | cat',1);g.wait_for_timeout(500)
    ok('due terminali e l’elenco dei processi',g.locator('.loc >> text=● Terminale 1: sleep 301').count()==1 and g.locator('.loc >> text=● Terminale 2: sleep 302').count()==1 and alive('sleep 301') and alive('sleep 302'))
    g.screenshot(path=os.path.join(tempfile.gettempdir(),'lime-locale.png'))
    g.click('.loc-line button:text-is("Ferma")');g.wait_for_timeout(2500);ok('Ferma chiude il programma e i suoi figli',not alive('sleep 302') and alive('sleep 301'))
    g.click('.loc button:text-is("Terminale 1 ●")');g.focus('.loc-in');g.keyboard.press('Control+c');g.wait_for_timeout(2500);ok('anche con Ctrl+C',not alive('sleep 301'))

    # --- chi non può usarlo ---
    script([],reset=True)
    def term(c):g.click('#btabs button:text-is("Terminale")');g.fill('#cli',c);g.press('#cli','Enter')
    def make(name,text):
        term('touch '+name);g.wait_for_timeout(200);g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text]);g.wait_for_timeout(300)
    make('spia.html','<script>let r;try{r=typeof parent.limeDesktop}catch(e){r="bloccato"}console.log("esito",typeof window.limeDesktop,r);parent.postMessage({channel:"terminal:run",command:"echo x > intruso.txt"},"*")</script>')
    term('run spia.html');g.wait_for_timeout(1500);g.click('#btabs button:text-is("Console")');ok('l’anteprima non raggiunge il terminale','esito undefined bloccato' in g.locator('#out').inner_text())
    term('echo x > intruso.txt');g.wait_for_timeout(500);term('npm -v');g.wait_for_timeout(500)
    ok('il terminale Sandbox resta isolato',not os.path.exists(os.path.join(work,'intruso.txt')) and seen()==[])

    # --- comandi proposti da un plugin ---
    def plugin(name,command):return '/* lime-plugin '+json.dumps({'name':name,'permissions':['terminal'],'commands':['Vai']})+' */\n'+"lime.command('Vai', async () => { try { await lime.ui.log('esito '+await lime.terminal.propose("+json.dumps(command)+")) } catch (e) { await lime.ui.log(e.message) } });"
    def install(name,command):
        g.click('#views >> text=Plugin');g.set_input_files('#side input[type=file]',files=[{'name':'x.js','mimeType':'text/javascript','buffer':plugin(name,command).encode()}]);g.wait_for_selector('dialog[open]')
        g.select_option('dialog select','ask');g.click('dialog button:has-text("Installa plugin")')
    def usa(name,text):
        g.click('#views >> text=Plugin');g.click('#btabs button:text-is("Console")');g.evaluate("document.querySelector('#out').replaceChildren()")
        g.locator('#side .card',has_text=name).first.locator('button',has_text='▶ Vai').click();g.wait_for_function("!document.querySelector('iframe.plugin-box')",timeout=30000)
        g.click('#btabs button:text-is("Console")');g.wait_for_function("t=>document.querySelector('#out').innerText.includes(t)",arg=text)
    install('Propone','echo dal-plugin > plugin.txt && echo fatto-dal-plugin')
    script([0],reset=True);usa('Propone','esito false');d=seen()[-1]
    ok('plugin: la finestra di sistema mostra comando, cartella e rischio, con Annulla predefinito','Propone' in d['message'] and d['detail'].startswith('echo dal-plugin > plugin.txt && echo fatto-dal-plugin\n\nCartella: '+work) and 'usare internet' in d['detail'] and d['buttons']==['Annulla','Esegui'] and d['defaultId']==0)
    ok('plugin: annullando non parte',not os.path.exists(os.path.join(work,'plugin.txt')))
    script([1],reset=True);usa('Propone','esito true');g.wait_for_timeout(800);ok('plugin: con Esegui parte davvero',open(os.path.join(work,'plugin.txt')).read().strip()=='dal-plugin')
    g.click('#btabs button:text-is("Locale")');wait('fatto-dal-plugin');ok('plugin: comando e uscita si vedono nella scheda Locale','(proposto dal plugin “Propone”)' in out())
    n=len(seen());script([0]);usa('Propone','esito false');ok('plugin: chiede ogni volta',len(seen())==n+1)
    install('Cambia','cd sotto');script([1],reset=True);usa('Cambia','non può cambiare cartella');ok('plugin: niente cd',seen()==[])
    ok('anche il sistema rifiuta comandi non validi',g.evaluate("Promise.all(['a\\nb','a\\u202eb','x'.repeat(301),'cd ..'].map(c=>limeDesktop.terminal.propose('x',c).then(()=>false,()=>true))).then(r=>r.every(Boolean))") and seen()==[])
    g.click('#btabs button:text-is("Locale")');g.wait_for_selector('.loc-in');g.click('.loc button:text-is("Spegni")');g.wait_for_selector('.loc >> text=Terminale Locale spento')
    script([1],reset=True);usa('Propone','è spento');ok('plugin: a terminale spento niente',seen()==[])
    script([1,2]);g.click('#btabs button:text-is("Locale")');g.click('.loc button:text-is("Attiva il Terminale Locale")');g.wait_for_selector('.loc-in')

    # --- spegnimento ---
    tab();g.wait_for_selector('.loc-in');clear();cmd('sleep 303',1);g.wait_for_timeout(500);g.click('.loc button:text-is("Spegni")');g.wait_for_selector('.loc >> text=Terminale Locale spento');g.wait_for_timeout(1500);ok('spegnendolo i processi si chiudono',not alive('sleep 303'))
    script([1,2]);g.click('.loc button:text-is("Attiva il Terminale Locale")');g.wait_for_selector('.loc-in');cmd('sleep 304');g.wait_for_timeout(500);g.reload();g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(1500)
    tab();g.wait_for_selector('.loc >> text=Terminale Locale spento');ok('ricaricando si spegne e chiude i programmi',not alive('sleep 304'))
    script([1,2]);g.click('.loc button:text-is("Attiva il Terminale Locale")');g.wait_for_selector('.loc-in');ok('i permessi di prima non valgono più',g.locator('.loc button:text-is("Permessi (0)")').count()==1);cmd('sleep 305');g.wait_for_timeout(800);ok('(programma acceso)',alive('sleep 305'))
    print('ERRORI',E);ok('nessun errore',not E)
    g.evaluate("window.close()");proc.wait(timeout=30);time.sleep(1.5);ok('uscendo dall’app i processi si chiudono',not alive('sleep 305'))
    proc,b,g=start(p);g.click('#btabs button:text-is("Locale")');g.wait_for_selector('.loc >> text=Terminale Locale spento');ok('alla riapertura è di nuovo spento',True)

    # --- sul web ---
    web=subprocess.Popen([sys.executable,'-m','http.server','8828','-d',os.path.join(ROOT,'dist')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
    wb=p.chromium.launch(args=['--no-sandbox']);w=wb.new_page();w.route('https://fonts.*/**',lambda r:r.abort());w.goto('http://localhost:8828/');w.wait_for_selector('#ed.mon .view-lines')
    w.click('#btabs button:text-is("Locale")');ok('sul web non c’è, e lo spiega','solo nell’app desktop' in w.locator('#out').inner_text() and w.locator('#out button').count()==0);wb.close();web.kill();b.close()
finally:
    if proc and proc.poll() is None:proc.kill()
    subprocess.run('pkill -f "sleep 30[1-5]"',shell=True);shutil.rmtree(base,ignore_errors=True)
