# AI più veloce e chiara: solo i file collegati, modifiche parziali, avviso di richiesta grande, errori spiegati (server finti).
import subprocess,time,json,threading
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
mode={'m':'edit'};bodies=[]
AVG='export function somma(a){return a}\nexport function media(a){return somma(a)/a.length}\n'
class O(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def head(s,code=200):
        s.send_response(code)
        for k in ['Origin','Headers','Methods']:s.send_header('Access-Control-Allow-'+k,'*')
        s.end_headers()
    def do_OPTIONS(s):s.head()
    def w(s,o):s.wfile.write((json.dumps(o)+'\n').encode());s.wfile.flush()
    def do_GET(s):
        s.head()
        if s.path=='/api/tags':s.w({'models':[{'name':'qwen:4b','size':3}]})
        elif s.path=='/v1/models':s.w({'data':[{'id':'finto'}]})
        else:s.w({})
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path=='/api/show':s.head();return s.w({'capabilities':['completion']})
        if s.path=='/v1/chat/completions':s.head(int(mode['m']));return s.w({'error':{'message':'risposta originale'}})
        bodies.append(b);m=mode['m'];s.head()
        retry='non combaciavano' in b['messages'][1]['content']
        if m=='edit':r={'note':'aggiunta media','edits':[{'name':'calc.js','find':'export function somma(a){return a}\n','replace':AVG}]}
        elif m=='bad':r={'note':'intero','files':[{'name':'calc.js','content':AVG}]} if retry else {'note':'x','edits':[{'name':'calc.js','find':'non esiste','replace':'y'}]}
        else:r={'note':'niente','edits':[],'files':[]}
        try:
            if m=='wait':s.w({'message':{'thinking':'uhm'}});time.sleep(3)
            s.w({'message':{'content':json.dumps(r)}});s.w({'done':True,'prompt_eval_count':1,'eval_count':4})
        except Exception:pass
o=ThreadingHTTPServer(('localhost',11434),O);threading.Thread(target=o.serve_forever,daemon=True).start()
srv=subprocess.Popen(['python3','-m','http.server','8778','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
files={'main.js':"import {somma} from './calc.js';\nsomma([1]);\n",'calc.js':'export function somma(a){return a}\n','lontano.js':'const SEGRETO_LONTANO=1\n'}
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1300,'height':850});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8778/');g.wait_for_selector('#views')
    def load(f):
        g.evaluate("f=>{const d=JSON.parse(localStorage.lime);Object.assign(d,{files:f,open:['main.js'],active:'main.js'});localStorage.lime=JSON.stringify(d)}",f);g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    g.click('#bai');g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_selector('text=Diagnosi di');g.click('#aiview >> text=Apri editor')
    load(files)
    def ask(t='aggiungi la funzione media'):
        g.keyboard.press('Control+k');g.keyboard.type(t);g.keyboard.press('Enter')
    out=lambda:g.inner_text('#out')
    ask();g.wait_for_selector('text=Applica modifiche');q=bodies[-1]['messages'][1]['content']
    ok('inviati solo i file collegati','somma([1])' in q and 'SEGRETO_LONTANO' not in q and 'lontano.js' in q)
    ok('dimensione detta prima',' token: 2 file su 3, file collegati' in out())
    ok('differenze mostrate','+ export function media' in out())
    g.click('text=Applica modifiche');g.wait_for_timeout(300);ok('modifica parziale applicata',json.loads(g.evaluate('localStorage.lime'))['files']['calc.js']==AVG)
    load(files);g.click('#btabs >> text=Attività AI');g.select_option('[aria-label="Invia al modello"]','file');mode['m']='none';n=len(bodies);ask('controlla');g.wait_for_selector('#out >> text=niente')
    ok('solo il file attivo','export function somma' not in bodies[-1]['messages'][1]['content'])
    g.reload();g.wait_for_selector('#ed.mon .monaco-editor');g.click('#btabs >> text=Attività AI');ok('scelta ricordata',g.input_value('[aria-label="Invia al modello"]')=='file');g.select_option('[aria-label="Invia al modello"]','linked')
    mode['m']='bad';n=len(bodies);ask();g.wait_for_selector('text=Applica modifiche');ok('modifiche che non combaciano: chiede il file intero',len(bodies)==n+2 and 'non combaciano' in out());g.click('text=Scarta')
    mode['m']='wait';ask();g.wait_for_selector('#live >> text=sta ragionando');ok('stato leggibile con i secondi',g.inner_text('#live').endswith(' s') and g.locator('#out summary:has-text("Testo grezzo")').count()==1);g.wait_for_selector('#out >> text=niente')
    mode['m']='none';load({**files,'main.js':"import './calc.js';\n//"+'x'*40000})
    n=len(bodies);ask();g.wait_for_selector('text=Invia comunque');ok('richiesta grande: chiede conferma',len(bodies)==n and 'Richiesta grande' in out())
    g.click('text=Non inviare');g.wait_for_selector('#out >> text=richiesta annullata');ok('non inviata',len(bodies)==n)
    ask();g.click('text=Invia comunque');g.wait_for_selector('#out >> text=niente');ok('inviata dopo il sì',len(bodies)==n+1 and bodies[-1]['options']['num_ctx']>=16384)
    # Servizio API compatibile OpenAI: errori con indicazioni.
    load(files)
    g.evaluate("()=>{const d=JSON.parse(localStorage.lime);d.ai.providers.push({id:'custom',type:'custom',name:'Finto',endpoint:'http://localhost:11434/v1',model:'finto',models:[{id:'finto'}],status:'ok'});d.ai.active='custom';localStorage.lime=JSON.stringify(d)}");g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    for code,tip in [('401','La chiave API non è valida'),('402','Credito finito'),('429','Troppe richieste'),('413','Richiesta troppo grande'),('503','problema temporaneo')]:
        mode['m']=code;ask();g.wait_for_selector(f'#out >> text={tip}');ok('errore '+code+' spiegato','risposta originale' in out())
    ok('nessun errore pagina',not E);print('TUTTO OK');b.close()
finally: srv.kill();o.shutdown()
