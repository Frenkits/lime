# Cartella del PC nell'app desktop: file veri su disco; solo le finestre di sistema sono simulate.
# Uso: xvfb-run -a python3 test_folder.py   (dopo npm run build)
import subprocess,time,os,json,shutil,tempfile,urllib.request
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.abspath(__file__))
BIN=subprocess.check_output(['node','-p','require("electron")'],cwd=ROOT,text=True).strip()
ARGS=[os.path.join(ROOT,'tests','electron-dialogs.cjs'),'--remote-debugging-port=8828']+(['--no-sandbox'] if hasattr(os,'geteuid') and os.geteuid()==0 else [])
base=tempfile.mkdtemp(prefix='lime-folder-');data=os.path.join(base,'dati');work=os.path.join(base,'sito');D=os.path.join(base,'dialoghi.json')
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
def put(name,text,mode='w'):
    p=os.path.join(work,name);os.makedirs(os.path.dirname(p),exist_ok=True)
    with open(p,'wb') as f:f.write(text if isinstance(text,bytes) else text.encode())
def get(name):
    with open(os.path.join(work,name),'rb') as f:return f.read()
there=lambda n:os.path.exists(os.path.join(work,n))
put('main.js','console.log(1);\n');put('src/util/somma.js','export const somma=(a,b)=>a+b;\n');put('win.txt',b'\xef\xbb\xbfuno\r\ndue\r\n')
put('.env','SEGRETO=abc\n');put('chiave.js','const k="sk-abcdefghijklmnopqrstuvwxyz123456";\n');put('node_modules/x/index.js','1\n');put('.git/config','[x]\n');put('foto.bin',b'\x00\x01\x02')
outside=os.path.join(base,'fuori.txt');open(outside,'w').write('non toccare')
os.symlink(outside,os.path.join(work,'legame.txt'));os.symlink(base,os.path.join(work,'su'))
json.dump({'answers':[],'seen':[],'folder':work},open(D,'w'))
def start(p):
    proc=subprocess.Popen([BIN,*ARGS],env={**os.environ,'LIME_DATA':data,'LIME_DIALOGS':D},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for i in range(60):
        try:urllib.request.urlopen('http://127.0.0.1:8828/json/version');break
        except Exception:time.sleep(0.5)
    b=p.chromium.connect_over_cdp('http://127.0.0.1:8828')
    for i in range(60):
        pages=[x for c in b.contexts for x in c.pages if x.url.startswith('app://')]
        if pages:break
        time.sleep(0.5)
    g=pages[0];g.wait_for_selector('#ed.mon .view-lines',timeout=60000);g.wait_for_timeout(800)
    return proc,b,g
proc=None
try:
  with sync_playwright() as p:
    E=[];proc,b,g=start(p)
    def watch(g):g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) or str(e)=='Canceled' else E.append(str(e)))
    watch(g)
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    side=lambda:g.inner_text('#side')
    press=lambda t:g.click('dialog button:text-is("'+t+'")')
    def wait(t):g.wait_for_function("t=>document.body.innerText.includes(t)",arg=t)
    def type_in(name,text):
        g.evaluate("([n,t])=>limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text]);g.wait_for_timeout(600)
    def openf(name):
        g.locator('#side button[title^="'+name+'"]').click();g.wait_for_timeout(400)
    def save():g.click('#bsave');g.wait_for_timeout(700)
    def reload():g.click('#side button:text-is("Ricarica")');g.wait_for_timeout(1000)
    before=S()['files']

    g.click('#side button:text-is("Apri cartella del PC")');g.wait_for_selector('dialog[open] >> text=Entrano');t=g.inner_text('dialog')
    ok('riepilogo: cosa entra e cosa resta fuori','Entrano 3 file' in t and 'contengono chiavi' in t and 'online' in t)
    press('Apri cartella');wait('Tutto salvato sul PC')
    files=S()['files']
    ok('entrano i file di testo, con le cartelle',sorted(files)==['main.js','src/util/somma.js','win.txt'])
    ok('fuori: chiavi, .env, node_modules, .git, binari, collegamenti',not any(x in json.dumps(files) for x in ['SEGRETO','sk-abc','non toccare','[x]']))
    ok('albero delle cartelle',g.locator('#side summary:text-is("src")').count()==1 and g.locator('#side summary:text-is("util")').count()==1)
    ok('nessuna automazione già accesa',S()['autos']==[])
    if os.environ.get('LIME_SHOT'):
        g.locator('#side button[title^="main.js"]').click();g.wait_for_timeout(400);type_in('main.js','console.log(2);\n');g.screenshot(path=os.environ['LIME_SHOT']);type_in('main.js','console.log(1);\n')
    if os.environ.get('LIME_SHOT'):
        g.locator('#side button[title^="main.js"]').click();g.wait_for_timeout(400);type_in('main.js','console.log(2);\n');g.screenshot(path=os.environ['LIME_SHOT']);type_in('main.js','console.log(1);\n')

    # scrivere: solo quando lo chiedi
    openf('main.js');type_in('main.js','console.log(2);\n');ok('modifica non salvata: sul PC non cambia',get('main.js')==b'console.log(1);\n' and 'Da salvare: 1' in side() and g.locator('#side button.unsaved').count()==1)
    save();ok('Ctrl+S / Salva scrive sul PC',get('main.js')==b'console.log(2);\n' and 'Tutto salvato' in side())
    def copies():
        out=[]
        for d,_,fs in os.walk(os.path.join(data,'copie')):out+=[open(os.path.join(d,f),'rb').read() for f in fs if f.endswith('.copia')]
        return out
    ok('copia di prima, fuori dalla cartella',b'console.log(1);\n' in copies())
    openf('win.txt');g.click('#ed .view-lines');g.keyboard.press('Control+End');g.keyboard.type('tre');g.wait_for_timeout(600);g.keyboard.press('Control+s');g.wait_for_timeout(800)
    ok('restano BOM e a capo di Windows',get('win.txt')==b'\xef\xbb\xbfuno\r\ndue\r\ntre')

    # cambiamenti fatti fuori
    put('main.js','fuori\n');put('nuovo-fuori.txt','ciao\n');reload();s=S()['files']
    ok('ciò che cambia fuori entra',s['main.js']=='fuori\n' and s['nuovo-fuori.txt']=='ciao\n')
    openf('main.js');type_in('main.js','mio\n');put('main.js','loro\n');save();g.wait_for_selector('dialog[open] >> text=cambiato fuori')
    ok('conflitto: chiede, e intanto non scrive',get('main.js')==b'loro\n');press('Annulla');reload();ok('ricaricando la tua modifica resta',S()['files']['main.js']=='mio\n' and get('main.js')==b'loro\n')
    save();g.wait_for_selector('dialog[open]');press('Salva la mia');g.wait_for_timeout(700);ok('salva la mia, con copia di quella del PC',get('main.js')==b'mio\n' and b'loro\n' in copies())
    type_in('main.js','mio 2\n');put('main.js','loro 2\n');save();g.wait_for_selector('dialog[open]');press('Prendi quella del PC');g.wait_for_timeout(700);ok('prendi quella del PC',S()['files']['main.js']=='loro 2\n' and get('main.js')==b'loro 2\n')

    # nuovo file, salva tutto, rinomina, elimina
    g.click('#side button:text-is("Nuovo file")');g.fill('dialog input','docs/note.md');press('Crea file');g.wait_for_timeout(600)
    ok('nuovo file: ancora solo in LIME',not there('docs/note.md') and 'Da salvare: 1' in side())
    g.click('#side button:text-is("Salva tutto")');t=g.inner_text('dialog');ok('elenco prima di scrivere','nuovo     docs/note.md' in t and not there('docs/note.md'));g.click('dialog button:text-is("Salva tutto")');g.wait_for_timeout(800);ok('salva tutto crea cartella e file',there('docs/note.md'))
    g.click('#side button[aria-label="Rinomina docs/note.md"]');g.fill('dialog input','docs/appunti.md');press('Rinomina');g.wait_for_timeout(800);ok('rinomina anche sul PC',there('docs/appunti.md') and not there('docs/note.md'))
    g.click('#side button[aria-label="Elimina docs/appunti.md"]');t=g.inner_text('dialog');press('Conferma');g.wait_for_timeout(1500)
    ok('elimina: avvisa, e va nel Cestino','Cestino' in t and not there('docs/appunti.md'))
    # un file tolto in un altro modo non sparisce dal PC
    g.evaluate("()=>{}");g.click('#side button:text-is("Nuovo file")');g.fill('dialog input','tmp.txt');press('Crea file');g.wait_for_timeout(300);save()
    g.click('#btabs button:text-is("Terminale")');g.fill('#cli','rm tmp.txt');g.press('#cli','Enter');g.wait_for_timeout(500)
    if g.locator('dialog[open]').count():press('Conferma')
    g.wait_for_timeout(500);reload();ok('tolto dal terminale Sandbox: resta sul PC, si può recuperare',there('tmp.txt') and 'tmp.txt' not in S()['files'] and 'tolto in LIME' in side())
    g.click('#side button:text-is("Recupera")');g.wait_for_timeout(600);ok('recuperato','tmp.txt' in S()['files'])

    # il sistema rifiuta da solo i percorsi pericolosi
    bad=g.evaluate("""async()=>{const id=JSON.parse(localStorage.lime).linked.id,out=[];
for(const name of ['../fuori.txt','/etc/x','a\\\\b','su/fuori.txt','legame.txt','.git/config','node_modules/x/index.js','con.txt','x:y','a/../../z']){
try{await limeDesktop.folder.write({id,name,content:'PRESO',expected:null,force:true});out.push(name)}catch{}}
try{await limeDesktop.folder.write({id:'inventato',name:'a.txt',content:'x'});out.push('id')}catch{}
return out}""")
    ok('niente scritture fuori o in zone escluse: '+str(bad),bad==[] and open(outside).read()=='non toccare' and get('.git/config')==b'[x]\n')
    r=g.evaluate("async()=>limeDesktop.folder.write({id:JSON.parse(localStorage.lime).linked.id,name:'.env',content:'X',expected:null})");ok('un file rimasto fuori non si sovrascrive senza chiedere',r.get('conflict') and get('.env')==b'SEGRETO=abc\n')
    ok('l’anteprima non ha accesso alla cartella',g.evaluate("""new Promise(r=>{const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc='<script>parent.postMessage(typeof window.limeDesktop,"*")<\\/script>';addEventListener('message',e=>{f.remove();r(e.data)},{once:true});document.body.append(f)})""")=='undefined')

    # riapertura: collegamento ricordato
    type_in_name='main.js';openf('main.js');type_in('main.js','non salvato\n');put('src/util/altro.js','x\n')
    b.close();proc.terminate();proc.wait(20);proc,b,g=start(p);watch(g);g.wait_for_timeout(1500)
    ok('alla riapertura: collegata, con la modifica non salvata e il file nuovo di fuori',S()['linked']['path'].endswith('sito') and S()['files']['main.js']=='non salvato\n' and S()['files'].get('src/util/altro.js')=='x\n' and get('main.js')!=b'non salvato\n')

    # gli altri progetti restano come prima
    g.select_option('#project',label='Il mio progetto');g.wait_for_timeout(800);ok('l’altro progetto è com’era e non è collegato',S()['files']==before and S()['linked'] is None)
    save();ok('salvare qui non tocca la cartella',get('main.js')!=before['main.js'].encode())
    g.wait_for_timeout(5000);g.select_option('#project',label='sito');g.wait_for_timeout(1500)  # prima finisce il Guardiano del salvataggio
    g.click("#side button:text-is(\"Scollega\")");press('Conferma');g.wait_for_timeout(600);save();ok('scollegata: non scrive più',S()['linked'] is None and get('main.js')!=b'non salvato\n' and S()['files']['main.js']=='non salvato\n')
    # eliminare il progetto collegato non tocca la cartella
    g.click('#side button:text-is("Apri cartella del PC")');g.wait_for_selector('dialog[open] >> text=Entrano');press('Apri cartella');wait('Tutto salvato sul PC')
    snapshot={n:get(n) for n in ['main.js','win.txt','.env']};g.select_option('#project',label='Gestisci progetti…');g.locator('dialog .row',has_text='(aperto)').locator('text=Elimina').click();t=g.inner_text('dialog');press('Conferma');g.wait_for_timeout(1200)
    ok('progetto collegato eliminato: la cartella resta',('non vengono toccati' in t) and S()['linked'] is None and all(get(n)==v for n,v in snapshot.items()))
    ok('e LIME dimentica il collegamento',json.load(open(os.path.join(data,'cartelle.json')))=={})
    ok('nessun errore',not E or print(E))
    b.close()
finally:
    if proc:proc.kill()
    shutil.rmtree(base,ignore_errors=True)
