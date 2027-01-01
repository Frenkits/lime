# La lavagna che lavora, nel browser: AI finte (due locali e una "online") che bocciano, chiedono e falliscono.
import subprocess,time,json,threading
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
mode={'m':'normal'};log=[];hold=threading.Event();hold.set()
KEYTXT='sk-proj-'+'A'*40
class O(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def head(s,code=200):
        s.send_response(code)
        for k in ['Origin','Headers','Methods']:s.send_header('Access-Control-Allow-'+k,'*')
        s.end_headers()
    def do_OPTIONS(s):s.head()
    def do_GET(s):
        s.head();s.wfile.write(json.dumps({'models':[{'name':'qwen:4b','size':3},{'name':'gemma:2b','size':3}]} if s.path=='/api/tags' else {'data':[{'id':'finto'}]} if s.path=='/v1/models' else {}).encode())
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path=='/api/show':s.head();return s.wfile.write(b'{"capabilities":["completion"]}')
        model=b['model'];system=b['messages'][0]['content'];prompt=b['messages'][1]['content'];m=mode['m']
        name=system.split('“')[1].split('”')[0];kind='check' if 'Controlli il lavoro' in system else 'work'
        log.append({'name':name,'kind':kind,'model':model,'system':system,'prompt':prompt})
        hold.wait(30)
        if m=='down' and name=='Programma':s.head(500);return s.wfile.write(b'{"error":"guasto"}')
        if kind=='check':r={'ok':False,'objections':'manca il caso zero'} if sum(x['name']==name for x in log)==1 else {'ok':True}
        elif name=='Programma':r={'note':'codice pronto '+(KEYTXT if m=='key' else ''),'edits':[{'name':'calc.js','find':'const x = %s;'%(2 if 'Obiezioni di chi ti controlla' in prompt else 1),'replace':'const x = %s;'%(3 if 'Obiezioni di chi ti controlla' in prompt else 2)}]}
        else:r={'note':'nota di '+name+(' <img src=x onerror=alert(1)>' if name=='Risponde' else '')}
        s.head();text=json.dumps(r)
        try:
            if s.path=='/api/chat':s.wfile.write((json.dumps({'message':{'content':text}})+'\n'+json.dumps({'done':True,'prompt_eval_count':5,'eval_count':5})+'\n').encode())
            else:s.wfile.write(('data: '+json.dumps({'choices':[{'delta':{'content':text},'finish_reason':'stop'}],'usage':{'prompt_tokens':5,'completion_tokens':5}})+'\n\ndata: [DONE]\n\n').encode())
        except Exception:pass
o=ThreadingHTTPServer(('localhost',11434),O);threading.Thread(target=o.serve_forever,daemon=True).start()
srv=subprocess.Popen(['python3','-m','http.server','8830','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
files={'main.js':"import {x} from './calc.js';\nconsole.log(x);\n",'calc.js':'const x = 1;\nexport {x};\n'}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']);c=b.new_context(service_workers='block',viewport={'width':1400,'height':850});g=c.new_page();E=[]
    g.on('pageerror',lambda e:None if str(e)=='Canceled' else E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8830/');g.wait_for_selector('#ed.mon .view-lines')
    data=lambda:json.loads(g.evaluate('localStorage.lime'))
    def reload():g.reload();g.wait_for_selector('#ed.mon .view-lines')
    g.click('#bai');g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_selector('text=Diagnosi di');g.click('#aiview >> text=Apri editor')
    g.evaluate("""([files])=>{const d=JSON.parse(localStorage.lime);d.ai.providers.push({id:'custom',type:'custom',name:'Nuvola',endpoint:'http://localhost:11434/v1',model:'finto',models:[{id:'finto'}],status:'ok'});
      const local=d.ai.providers.find(x=>x.type==='ollama').id,n=(id,role,name,m,x,edit)=>({id,role,name,m,note:'',see:'all',files:[],edit,x,y:160});
      Object.assign(d,{files,open:['calc.js'],active:'calc.js',chat:[],boards:{now:'Prova',all:{Prova:{request:'cambia x',pos:{x:40,y:160},
      nodes:[n('n1','reason','Ragiona',local+'|qwen:4b',360,false),n('n2','code','Programma','custom|finto',680,true),n('n3','check','Controlla',local+'|gemma:2b',1000,false),n('n4','answer','Risponde',local+'|qwen:4b',1320,false)],
      edges:[{from:'start',to:'n1',type:'pass',rounds:2},{from:'n1',to:'n2',type:'pass',rounds:2},{from:'n2',to:'n3',type:'check',rounds:2},{from:'n3',to:'n4',type:'pass',rounds:2}]}}}});localStorage.lime=JSON.stringify(d)}""",[files]);reload()
    def open_():
        g.keyboard.press('Control+k');g.keyboard.type('Lavagna delle AI');g.keyboard.press('Enter');g.wait_for_selector('#board .bd-node')
    node=lambda name:g.locator('#board .bd-node',has=g.locator(f'b:text-is("{name}")'))
    panel=lambda:g.locator('.bd-panel').inner_text()
    bar=lambda t:g.click(f'.bd-bar button:text-is("{t}")')
    def wait(text,t=30000):
        try:g.wait_for_function("t=>document.querySelector('.bd-panel').innerText.includes(t)",arg=text,timeout=t)
        except Exception:print('DBG',[(x['name'],x['kind']) for x in log],panel()[:900],flush=True);raise
    def calls(n):
        for i in range(300):
            if len(log)>=n:return True
            g.wait_for_timeout(100)
        return False
    def closerun():g.click('.bd-panel button:text-is("Chiudi l’esecuzione e modifica lo schema")') if g.locator('.bd-panel button:text-is("Chiudi l’esecuzione e modifica lo schema")').count() else g.click('.bd-panel button:text-is("Torna al riepilogo")')
    def start():
        bar('▶ Avvia');g.wait_for_selector('#dlg >> text=Prima di partire');g.click('#dlg button:text-is("Avvia")')
    open_();bar('Adatta')

    # --- riepilogo ---
    bar('▶ Avvia');g.wait_for_selector('#dlg >> text=Prima di partire');d=g.inner_text('#dlg')
    ok('prima di partire dice chi, dove e quali file',d.count('sul tuo PC')==3 and 'ONLINE' in d and 'calc.js' in d and 'al massimo 8' in d and 'token' in d and 'arrivare anche ai servizi online' in d)
    g.click('#dlg >> text=Annulla');g.wait_for_timeout(300);ok('annullando nessuna chiamata',log==[])

    # --- esecuzione completa ---
    hold.clear();start();ok('parte dal primo blocco',calls(1) and log[0]['name']=='Ragiona')
    g.wait_for_selector('.bd-node.st-working');ok('si vede chi sta lavorando','sta lavorando' in node('Ragiona').inner_text() and 'in attesa' in node('Risponde').inner_text())
    g.screenshot(path='/tmp/lavagna-lavora.png')
    ok('durante il lavoro lo schema è bloccato',g.locator('.bd-bar [aria-label="Aggiungi blocco"]').is_disabled());node('Programma').click();g.keyboard.press('Delete');g.wait_for_timeout(200);ok('anche dalla tastiera',node('Programma').count()==1)
    g.click('.bd-panel button:text-is("Torna al riepilogo")');g.fill('[aria-label="Messaggio alle AI"]','usa i commenti');g.press('[aria-label="Messaggio alle AI"]','Enter')
    bar('⏸ Pausa');hold.set();g.wait_for_timeout(1500);ok('in pausa non partono altre chiamate',len(log)==1 and 'In pausa' in panel());bar('▶ Riprendi')
    wait('Esecuzione finita')
    ok('segue le frecce, con la correzione',[x['name'] for x in log]==['Ragiona','Programma','Controlla','Programma','Controlla','Risponde'])
    ok('il mio messaggio arriva a chi lavora dopo','usa i commenti' in log[1]['prompt'])
    ok('ogni blocco usa il suo modello',[x['model'] for x in log]==['qwen:4b','finto','gemma:2b','finto','gemma:2b','qwen:4b'])
    ok('risposta finale e file da approvare','nota di Risponde' in panel() and 'calc.js' in panel())
    ok('testo dei modelli mostrato come testo',g.locator('#board img').count()==0)
    ok('nulla cambia senza approvazione',data()['files']['calc.js']==files['calc.js'])
    ok('tutti i blocchi finiti',g.locator('.bd-node.st-done').count()==4)
    g.screenshot(path='/tmp/lavagna-finita.png')
    node('Programma').click();t=panel();ok('di un blocco leggo cosa ha risposto',t.count('Ha ricevuto')==2 and 'Correzione' in t and 'codice pronto' in t)
    g.locator('.bd-panel summary').last.click();g.wait_for_timeout(200);ok('e cosa ha ricevuto','manca il caso zero' in panel())
    g.click('.bd-panel button:text-is("Torna al riepilogo")');g.click('.bd-panel button:text-is("Vedi le modifiche e approva")')
    ok('porta alle modifiche, con il confronto',not g.is_visible('#board') and 'const x = 3;' in g.inner_text('#out'))
    g.click('#out >> text=Applica modifiche');g.wait_for_timeout(500);ok('approvando si applica',data()['files']['calc.js']=='const x = 3;\nexport {x};\n')
    ok('domanda e risposta restano nella chat',[m['kind'] for m in data()['chat'] if m['kind'] in('user','final')]==['user','user','final'])

    # --- un modello che non risponde ---
    g.evaluate("f=>{const d=JSON.parse(localStorage.lime);d.files=f;localStorage.lime=JSON.stringify(d)}",files);reload();open_()
    mode['m']='down';log.clear();start();g.wait_for_selector('.bd-question')
    ok('si ferma e chiede','“Programma” non risponde' in panel() and [x['name'] for x in log]==['Ragiona','Programma'] and node('Programma').get_attribute('class').count('st-failed')==1)
    g.click('.bd-question button:text-is("Riprova")');ok('Riprova usa lo stesso modello',calls(3) and log[2]['model']=='finto');g.wait_for_selector('.bd-question')
    g.click('.bd-question button:text-is("Salta questo blocco")');wait('Esecuzione finita');ok('saltandolo va avanti e lo dice','Blocchi saltati: Programma' in panel() and log[-1]['name']=='Risponde' and 'Nessuna modifica ai file' in panel())
    closerun();log.clear();start();g.wait_for_selector('.bd-question');g.click('.bd-question button:text-is("Ferma tutto")');wait('Fermata')
    ok('Ferma tutto non cambia niente',data()['files']['calc.js']==files['calc.js'] and len(log)==2)

    # --- ferma, concludi, chiave ---
    mode['m']='normal';closerun();log.clear();hold.clear();start();calls(1);bar('■ Ferma');wait('Fermata');hold.set();g.wait_for_timeout(500);ok('Ferma durante una chiamata',len(log)==1)
    closerun();log.clear();hold.clear();start();calls(1);bar('Concludi ora');hold.set();wait('Esecuzione finita');ok('Concludi ora va diritto alla risposta',[x['name'] for x in log]==['Ragiona','Risponde'])
    closerun();log.clear();mode['m']='key';hold.clear();start();calls(1);bar('Chiudi');hold.set();ok('continua anche con la lavagna chiusa',calls(6));open_();wait('Esecuzione finita')
    node('Programma').click();ok('una chiave ripetuta da un’AI non compare né si salva',KEYTXT not in panel() and KEYTXT not in g.evaluate('localStorage.lime'))
    ok('nessun errore',not E) if not E else (print(E),ok('nessun errore',False))
    b.close()
finally:
    hold.set();srv.kill();o.shutdown()
