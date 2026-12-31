# Stanza di collaborazione nel browser: due modelli locali e uno "online" finti, che si contraddicono, falliscono e rispondono male.
import subprocess,time,json,threading
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
mode={'m':'normal'};log=[]
KEYTXT='sk-proj-'+'A'*40
class O(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def head(s,code=200):
        s.send_response(code)
        for k in ['Origin','Headers','Methods']:s.send_header('Access-Control-Allow-'+k,'*')
        s.end_headers()
    def do_OPTIONS(s):s.head()
    def w(s,t):s.wfile.write(t.encode());s.wfile.flush()
    def do_GET(s):
        s.head()
        if s.path=='/api/tags':s.w(json.dumps({'models':[{'name':'qwen:4b','size':3},{'name':'gemma:27b','size':17000000000}]}))
        elif s.path=='/v1/models':s.w(json.dumps({'data':[{'id':'finto'}]}))
        else:s.w('{}')
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path=='/api/show':s.head();return s.w('{"capabilities":["completion"]}')
        model=b['model'];system=b['messages'][0]['content'];prompt=b['messages'][1]['content'];m=mode['m']
        kind='merge' if 'Sei il coordinatore' in system else 'check' if 'Controlla la soluzione' in system else 'review' if 'Leggi le proposte' in system else 'propose'
        log.append({'model':model,'kind':kind,'prompt':prompt,'system':system,'keep':b.get('keep_alive')})
        if m=='down' and model=='gemma:27b':s.head(500);return s.w('{"error":"guasto"}')
        if m=='boss' and model=='qwen:4b' and kind!='propose':s.head(500);return s.w('{"error":"guasto"}')
        edit=lambda v:[{'name':'calc.js','find':'const x = 1;','replace':'const x = %s;'%v}]
        if kind=='propose':r={'note':'proposta di '+model+(' '+KEYTXT if m=='key' else ''),'edits':edit(2)}
        elif kind=='review':r={'critique':[{'to':'P1','text':'critica di '+model}],'agree':False,'note':'rivista da '+model}
        elif kind=='check':r={'ok':False,'objections':'manca il caso zero'} if model=='finto' else {'ok':True}
        else:r={'note':'risposta unica della squadra','edits':edit(9)}
        s.head()
        if m=='slow':time.sleep(1.5)
        text='parole libere senza formato' if m=='junk' and model=='finto' else json.dumps(r)
        try:
            if s.path=='/api/chat':s.w(json.dumps({'message':{'content':text}})+'\n'+json.dumps({'done':True,'prompt_eval_count':5,'eval_count':5})+'\n')
            else:s.w('data: '+json.dumps({'choices':[{'delta':{'content':text},'finish_reason':'stop'}],'usage':{'prompt_tokens':5,'completion_tokens':5}})+'\n\ndata: [DONE]\n\n')
        except Exception:pass
o=ThreadingHTTPServer(('localhost',11434),O);threading.Thread(target=o.serve_forever,daemon=True).start()
srv=subprocess.Popen(['python3','-m','http.server','8822','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
files={'main.js':"import {x} from './calc.js';\nconsole.log(x);\n",'calc.js':'const x = 1;\nexport {x};\n','lontano.js':'const SEGRETO_LONTANO=1\n'}
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1300,'height':900});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8822/');g.wait_for_selector('#views')
    def data():return json.loads(g.evaluate('localStorage.lime'))
    def reload():g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    def load(first='main.js',**extra):
        g.evaluate("([f,e,a])=>{const d=JSON.parse(localStorage.lime);Object.assign(d,{files:f,open:[a],active:a,chat:[],proposal:null},e);localStorage.lime=JSON.stringify(d)}",[files,extra,first]);reload()
    g.click('#bai');g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_selector('text=Diagnosi di');g.click('#aiview >> text=Apri editor')
    g.evaluate("()=>{const d=JSON.parse(localStorage.lime);d.ai.providers.push({id:'custom',type:'custom',name:'Nuvola',endpoint:'http://localhost:11434/v1',model:'finto',models:[{id:'finto'}],status:'ok'});localStorage.lime=JSON.stringify(d)}")
    load()
    ok('pulsante e scheda nuovi, spento all’inizio',g.get_attribute('#bcollab','aria-pressed')=='false' and g.locator('#btabs >> text=Collaborazione').count()==1)
    def key(t='cambia x'):
        g.keyboard.press('Control+k');g.keyboard.type(t);g.keyboard.press('Enter')
    out=lambda:g.text_content('#out')
    n=len(log);key();g.wait_for_selector('#out >> text=Applica modifiche')
    ok('spento: LIME risponde come prima, con un solo modello',len(log)==n+1);g.click('text=Scarta')
    # Squadra
    g.click('#bcollab');g.wait_for_selector('text=Aggiungi partecipante')
    for i in range(3):g.click('#dlg >> text=Aggiungi partecipante')
    opts=g.eval_on_selector('[aria-label="Modello di P1"]',"s=>[...s.options].map(o=>o.value)")
    pick=lambda i,m:g.select_option(f'[aria-label="Modello di P{i}"]',[v for v in opts if v.endswith('|'+m)][0])
    pick(1,'qwen:4b');pick(2,'gemma:27b');pick(3,'finto');g.select_option('[aria-label="Ruolo di P2"]','revisore')
    g.fill('[aria-label="Nome della squadra"]','Prova');g.click('text=Salva squadra')
    ok('squadra salvata con nome',len(data()['collab']['teams']['Prova']['members'])==3)
    g.click('#dlg >> button:text-is("Chiudi")')
    # Riepilogo e annullamento
    n=len(log);key();g.wait_for_selector('text=Prima di partire');d=g.inner_text('#dlg')
    ok('dice chi è locale e chi online',d.count('sul tuo PC')==2 and 'ONLINE' in d)
    ok('dice quali file, quante chiamate e i token','File inviati a tutti i partecipanti: ' in d and 'calc.js' in d and 'al massimo 10' in d and 'token' in d and 'lontano.js' not in d)
    ok('avvisa: il locale arriva online; modello pesante','arriva anche ai servizi online' in d and 'pesanti' in d)
    g.click('#dlg >> text=Annulla');g.wait_for_timeout(300);ok('annullato: nessuna chiamata',len(log)==n)
    def run(t='cambia x',go=True):
        key(t);g.wait_for_selector('text=Prima di partire');g.click('#dlg >> text=Avvia')
        if go:g.wait_for_selector('#out .bubble.final',timeout=30000)
    n=len(log);run();q=log[n:]
    ok('una sola risposta finale',g.locator('#out .bubble.final').count()==1 and 'risposta unica della squadra' in g.inner_text('#out .bubble.final'))
    ok('disaccordo scritto, non nascosto','Non tutti sono d’accordo' in g.inner_text('#out .bubble.final') and 'manca il caso zero' in out())
    ok('chiamate entro il massimo',len(q)==10)
    ok('file non scelti mai inviati',all('SEGRETO_LONTANO' not in x['prompt'] for x in q))
    ok('memoria liberata tra modelli Ollama diversi',all(x['keep']==0 for x in q if x['model']!='finto'))
    ok('chi scrive a chi, e le fasi','→ P1' in out() and 'Giro 1' in out() and 'Proposta' in out())
    ok('niente modificato senza approvazione',data()['files']['calc.js']==files['calc.js'] and g.locator('#out >> text=Applica modifiche').count()==1)
    tall=lambda:g.locator('#bot').bounding_box()['height']
    ok('il pannello si ingrandisce quando parte',tall()>600)
    g.click('#btabs .fold');g.wait_for_timeout(200);ok('con la freccia si abbassa anche da ingrandito',tall()<70)
    g.click('#btabs .fold');g.wait_for_timeout(200);ok('e si riapre alla misura normale',100<tall()<350)
    g.click('#out >> text=Ingrandisci');g.click('#out >> text=Riduci');ok('Ingrandisci e Riduci',tall()<350)
    g.click('#out >> text=Ingrandisci');r=g.locator('#grip').bounding_box();g.mouse.move(r['x']+300,r['y']+r['height']/2);g.mouse.down();g.mouse.move(r['x']+300,600);g.mouse.up();g.wait_for_timeout(200)
    ok('trascinando il bordo si ridimensiona',200<tall()<400)
    ok('la discussione resta chiusa dopo i ridisegni',g.locator('#out details').get_attribute('open') is None)
    g.click('#out summary:has-text("Discussione")');ok('la discussione si apre',g.locator('#out details .bubble').first.is_visible())
    g.click('#out summary:has-text("Discussione")');ok('e si richiude',not g.locator('#out details .bubble').first.is_visible())
    g.click('#out >> text=Applica modifiche');g.wait_for_timeout(300);ok('un solo confronto, applicato',data()['files']['calc.js']=='const x = 9;\nexport {x};\n')
    reload();g.click('#btabs >> text=Collaborazione');ok('chat salvata nel progetto','risposta unica della squadra' in out())
    n=len(log);g.fill('#collabin','e adesso?');g.press('#collabin','Enter');g.click('#dlg >> text=Avvia');g.wait_for_function("document.querySelectorAll('#out .bubble.final').length==2")
    ok('continua ricordando il discorso','risposta unica della squadra' in log[n]['prompt'] and 'e adesso?' in log[n]['prompt'])
    g.click('text=Cancella chat');g.click('#dlg >> text=Conferma');ok('chat cancellata',data()['chat']==[])
    # Errori
    mode['m']='down';load();run();ok('chi è guasto viene detto e non sostituito','P2' in out() and 'non risponde' in out() and 'Non viene sostituito' in out())
    mode['m']='junk';load();run();ok('risposta fuori formato segnalata','non ha rispettato il formato' in out())
    mode['m']='boss';load();run(go=False);g.wait_for_selector('text=Chi scrive la risposta finale?',timeout=30000)
    g.click('#out .row >> button:has-text("P3 · Nuvola")');g.wait_for_selector('#out .bubble.final',timeout=30000);ok('coordinatore guasto: scelgo io il sostituto','Nuovo coordinatore: P3' in out())
    mode['m']='key';load();run();ok('chiavi scritte da un’AI oscurate nella chat',KEYTXT not in g.evaluate('localStorage.lime').split('"proposal"')[0] and KEYTXT not in out())
    # Ferma, concludi ora, intervento
    mode['m']='slow';load();run(go=False);g.wait_for_selector('#collabstatus');g.fill('#collabin','usa nove');g.press('#collabin','Enter')
    ok('intervento visibile','usa nove' in out())
    g.click('text=Concludi ora');n0=len(log);g.wait_for_selector('#out .bubble.final',timeout=60000)
    ok('concludi ora: salta il giro',not any(x['kind']=='review' for x in log[n0:]) and 'senza il controllo' in out())
    ok('il mio messaggio arriva alle AI',any('usa nove' in x['prompt'] for x in log))
    load();run(go=False);g.wait_for_selector('#collabstatus');g.click('text=Ferma tutto');g.wait_for_selector('#out >> text=Collaborazione fermata')
    n=len(log);g.wait_for_timeout(2500);ok('ferma tutto: niente altre chiamate, niente modifiche',len(log)==n and data()['files']['calc.js']==files['calc.js'])
    load();run(go=False);g.wait_for_selector('#collabstatus');reload();g.click('#btabs >> text=Collaborazione');ok('ricaricato a metà: lo dice','interrotta' in out())
    # Limite mensile e file Python
    mode['m']='normal';load(limits={'requests':1,'budget':0,'warn':False});key();g.wait_for_selector('text=Prima di partire');ok('limite: avvisa prima','limite mensile' in g.inner_text('#dlg'));g.click('#dlg >> text=Annulla')
    files.clear();files.update({'main.py':'x = 1\n'});load('main.py',limits={'requests':0,'budget':0,'warn':False})
    n=len(log);run('controlla');ok('file Python: le AI lo sanno','Il file è Python' in log[n]['prompt'])
    g.click('#bcollab');ok('spento di nuovo',g.get_attribute('#bcollab','aria-pressed')=='false')
    ok('la vecchia squadra di agenti c’è ancora',(g.click('#bai'),g.click('#aiview >> button:text-is("Agenti e routing")'),g.locator('#aiview >> text=Avvia squadra').count()==1)[2])
    ok('nessun errore pagina',not[e for e in E if 'sandboxed' not in e])  # quello sul service worker lo causa Playwright nel riquadro di Python;print('TUTTO OK');b.close()
finally: srv.kill();o.shutdown()
