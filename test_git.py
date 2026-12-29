import subprocess,time,os,shutil,base64,tempfile
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8770','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    c.route('https://fonts.*/**',lambda r:r.abort())
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    ready=lambda:g.wait_for_selector('#ed.mon .monaco-editor')
    def term(cmd,expect):
        g.click('#btabs >> text=Terminale');g.evaluate("document.querySelector('#out').replaceChildren()")
        g.fill('#cli',cmd);g.press('#cli','Enter')
        # si aspetta la risposta, non l'eco del comando (che inizia con ">")
        try:g.wait_for_function("t=>[...document.querySelectorAll('#out pre')].some(p=>!p.textContent.startsWith('>')&&p.textContent.includes(t))",arg=expect,timeout=10000)
        except Exception:
            print('DIAG',cmd,g.inner_text('#out'),repr(S()['files']),S()['git']);raise
        g.wait_for_timeout(100)
    def edit(name,text):
        # scrive il file come farebbe l'editor, tramite il modello di Monaco
        g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text])
    side=lambda t:g.locator('#side button',has_text=t)
    g.goto('http://localhost:8770/');ready()
    edit('main.js','uno\ndue\ntre\nquattro\ncinque\n')
    g.click('#views >> text=Git');side('Inizializza Git').click();g.fill('dialog input[aria-label=Nome]','Prova');g.click('dialog button:has-text("Continua")')
    side('Branch: main').wait_for();side('Primo commit').wait_for();ok('init con primo commit',g.locator('#side >> text=Nessuna modifica').count())
    edit('main.js','UNO\ndue\ntre\nquattro\ncinque\n');side('~ main.js').wait_for();ok('modifica rilevata',1)
    side('~ main.js').click();ok('diff',g.locator('dialog .add >> text=+ UNO').count() and g.locator('dialog .del >> text=- uno').count());g.click('dialog button:has-text("Chiudi")')
    g.fill('#side input','prima modifica');side('Commit').last.click() if False else g.press('#side input','Enter');side('prima modifica').wait_for();ok('commit',g.locator('#side >> text=Nessuna modifica').count())
    # stessa lunghezza, nello stesso secondo: deve essere rilevata comunque
    edit('main.js','UNA\ndue\ntre\nquattro\ncinque\n');side('~ main.js').wait_for();ok('modifica di uguale lunghezza',1)
    side('↶').click();g.click('text=Conferma');g.wait_for_selector('#side >> text=Nessuna modifica');ok('annulla modifica',S()['files']['main.js'].startswith('UNO'))
    term('git branch idea','Ora sei sul branch idea')
    edit('main.js','UNO\ndue\ntre\nquattro\nCINQUE\n');g.evaluate("0");g.fill('#cli','touch nuovo.js');g.press('#cli','Enter')
    term('git commit -m "lavoro su idea"','Commit ')
    edit('main.js','sporco\n');term('git checkout main','modifiche non salvate');ok('cambio branch bloccato con modifiche',S()['files']['main.js']=='sporco\n')
    edit('main.js','UNO\ndue\ntre\nquattro\nCINQUE\n');term('git checkout main','Ora sei sul branch main')
    s=S();ok('checkout cambia i file',s['files']['main.js'].endswith('cinque\n') and 'nuovo.js' not in s['files'])
    edit('main.js','UNO\nDUE\ntre\nquattro\ncinque\n');term('git commit -m "lavoro su main"','Commit ')
    term('git merge idea','Merge: unito');s=S()
    ok('merge automatico',s['files']['main.js']=='UNO\nDUE\ntre\nquattro\nCINQUE\n' and 'nuovo.js' in s['files'])
    term('git merge idea','Merge: aggiornato');ok('merge ripetuto',1)
    term('git branch conflitto','Ora sei');edit('main.js','dal branch\n');term('git commit -m b','Commit ')
    term('git checkout main','Ora sei sul branch main');edit('main.js','da main\n');term('git commit -m m','Commit ')
    term('git merge conflitto','Merge: conflitti');t=S()['files']['main.js']
    ok('segni di conflitto','<<<<<<< attuale\nda main\n=======\ndal branch\n>>>>>>> conflitto\n' in t)
    term('git commit -m x','segni di conflitto');ok('commit bloccato',1)
    term('git checkout idea','merge da completare');ok('checkout bloccato durante merge',1)
    g.reload();ready();g.click('#views >> text=Git');side('Annulla merge').wait_for();ok('merge ricordato dopo ricarica',1)
    edit('main.js','risolto\n');g.wait_for_timeout(700);g.fill('#side input','risolto il conflitto');g.press('#side input','Enter');side('risolto il conflitto').wait_for();ok('conflitto risolto',not S()['git']['merging'])
    term('git branch vecchio','Ora sei');term('git checkout main','Ora sei sul branch main')
    g.click('#views >> text=Git');side('Branch: main').click();g.locator('dialog .row',has_text='idea').locator('text=Elimina').click();g.click('text=Conferma');g.wait_for_timeout(600)
    term('git branch','* main');ok('elimina branch unito',g.locator('#out >> text=idea').count()==0)
    E=[x for x in E if x!='Canceled'];ok('nessun errore nell’uso',not E or print(E))
    # controllo con il Git vero: copia il repository fuori dal browser
    dump=g.evaluate("""async()=>{const fs=new limeGit.FS('lime-git-p1').promises,out={};const walk=async d=>{for(const n of await fs.readdir(d)){const p=d+'/'+n;if((await fs.stat(p)).isDirectory())await walk(p);else{const b=await fs.readFile(p);out[p.slice(6)]=btoa(Array.from(b,x=>String.fromCharCode(x)).join(''))}}};await walk('/repo/.git');return out}""")
    d=tempfile.mkdtemp()
    for n,v in dump.items():
        os.makedirs(os.path.dirname(os.path.join(d,n)),exist_ok=True);open(os.path.join(d,n),'wb').write(base64.b64decode(v))
    for x in('objects','refs/heads'):os.makedirs(os.path.join(d,'.git',x),exist_ok=True)
    git=lambda *a:subprocess.run(['git','-C',d,*a],capture_output=True,text=True)
    f=git('fsck','--full');ok('git fsck del repository',f.returncode==0 or print(f.stderr))
    ok('git log legge i commit',"Merge del branch idea" in git('log','--format=%s').stdout and git('log','--merges','--oneline').stdout.count('\n')==2)
    ok('git mostra lo stesso file',git('show','HEAD:main.js').stdout=='risolto\n')
    shutil.rmtree(d)
    # la copia di lettura qui sopra apre un secondo accesso al database: si riparte puliti
    g.wait_for_timeout(1500);g.reload();ready();E.clear()
    g.select_option('#project',label='+ Nuovo progetto…');g.fill('dialog input','Altro');g.click('dialog >> text=Crea progetto')
    g.click('#views >> text=Git');side('Inizializza Git').wait_for();ok('Git separato per progetto',S()['git'] is None)
    g.select_option('#project',label='Il mio progetto');side('risolto il conflitto').wait_for();ok('cronologia al ritorno',1)
    c.set_offline(True);g.reload();ready();g.click('#views >> text=Git');side('risolto il conflitto').wait_for();ok('offline',1)
    g.screenshot(path='/tmp/git.png')
    E=[x for x in E if x!='Canceled'];ok('nessun errore',not E or print(E))
    b.close()
finally: srv.kill()
