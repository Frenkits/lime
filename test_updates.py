# Avviso di aggiornamento nell'app desktop. GitHub è finto; il browser di sistema non si apre davvero.
# Uso: xvfb-run -a python3 test_updates.py   (dopo npm run build)
import subprocess,time,os,json,shutil,tempfile,urllib.request
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.abspath(__file__))
BIN=subprocess.check_output(['node','-p','require("electron")'],cwd=ROOT,text=True).strip()
ARGS=[os.path.join(ROOT,'tests','electron-dialogs.cjs'),'--remote-debugging-port=8831']+(['--no-sandbox'] if hasattr(os,'geteuid') and os.geteuid()==0 else [])
base=tempfile.mkdtemp(prefix='lime-updates-');D=os.path.join(base,'dialoghi.json')
VERSION=json.load(open(os.path.join(ROOT,'package.json')))['version']
PAGE='https://github.com/Frenkits/lime/releases/latest'
json.dump({'answers':[],'seen':[],'folder':None},open(D,'w'))
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
gh={'status':200,'tag':'v99.0.0'};asked=[];proc=None
def github(r):
    asked.append(r.request.headers)
    r.fulfill(status=gh['status'],json={'tag_name':gh['tag'],'html_url':'https://cattivo.example/x.exe'},headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'})
try:
  with sync_playwright() as p:
    proc=subprocess.Popen([BIN,*ARGS],env={**os.environ,'LIME_DATA':os.path.join(base,'dati'),'LIME_DIALOGS':D},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for i in range(60):
        try:urllib.request.urlopen('http://127.0.0.1:8831/json/version');break
        except Exception:time.sleep(0.5)
    b=p.chromium.connect_over_cdp('http://127.0.0.1:8831')
    for i in range(60):
        pages=[x for c in b.contexts for x in c.pages if x.url.startswith('app://')]
        if pages:break
        time.sleep(0.5)
    g=pages[0];E=[];g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) or str(e)=='Canceled' else E.append(str(e)))
    g.route('https://api.github.com/**',github)
    def reload():g.reload();g.wait_for_selector('#ed.mon .view-lines',timeout=60000);g.wait_for_timeout(1500)
    upd=g.locator('#bupd')
    reload();ok('versione nuova: compare Aggiorna',upd.is_visible() and '99.0.0' in upd.get_attribute('title'))
    ok('a GitHub non va nessuna chiave',asked and not any('authorization' in h or 'cookie' in h for h in asked))
    if os.environ.get('LIME_SHOT'):
        g.click('#bapp');g.wait_for_timeout(500);g.screenshot(path=os.environ['LIME_SHOT']);g.click('dialog button:text-is("Chiudi")')
    upd.click();g.wait_for_timeout(1000)
    ok('Aggiorna apre solo la pagina di download di LIME',json.load(open(D)).get('opened')==[PAGE])
    ok('e non scarica né installa niente: LIME resta aperta',g.url.startswith('app://lime'))
    def check(text):
        g.click('#bapp');g.click('dialog button:text-is("Controlla aggiornamenti")');g.wait_for_function("t=>document.querySelector('dialog').innerText.includes(t)",arg=text,timeout=10000);g.click('dialog button:text-is("Chiudi")')
    for tag in ['v'+VERSION,'v0.9.0','<img src=x>']:
        gh['tag']=tag;reload();ok('nessun avviso per '+tag,not upd.is_visible())
    gh['tag']='v'+VERSION;check('sei aggiornato');ok('controllo a mano: sei aggiornato',True)
    gh['status']=404;check('non ci sono ancora versioni');ok('nessuna Release: lo dice',not upd.is_visible())
    gh['status']=500;check('Impossibile controllare');ok('GitHub non risponde: lo dice, senza errori',not upd.is_visible())
    gh['status']=200;gh['tag']='v99.0.0'
    g.click('#bapp');g.locator('dialog input[type=checkbox]').last.uncheck();g.click('dialog button:text-is("Chiudi")');n=len(asked);reload()
    ok('controllo spento: non chiede niente a GitHub',len(asked)==n and not upd.is_visible())
    check('Nuova versione 99.0.0');ok('spento, ma il controllo a mano funziona',upd.is_visible())
    g.click('#bapp');g.locator('dialog input[type=checkbox]').last.check();g.click('dialog button:text-is("Chiudi")');n=len(asked);reload();ok('riacceso: controlla di nuovo',len(asked)>n)
    ok('nessun errore',not E or print(E))
    b.close()
finally:
    if proc:proc.kill()
    shutil.rmtree(base,ignore_errors=True)
