import subprocess,time,json,threading
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
mode={'m':'ok'};bodies=[]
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
        if s.path=='/api/tags':s.w({'models':[{'name':'qwen3.5:4b','size':3}]})
        elif s.path=='/api/version':s.w({'version':'9.9'})
        else:s.w({'models':[{'name':'qwen3.5:4b','size':100,'size_vram':25}]})
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path=='/api/show':s.head();return s.w({'capabilities':['completion','thinking']})
        bodies.append(b);m=mode['m']
        if m=='404':s.head(404);return s.w({'error':'model not found'})
        s.head()
        try:
            if m=='silent':time.sleep(14);return
            text=json.dumps({'note':'ok','files':[{'name':'lento.js','content':'1'}]})
            n=len(text)//6
            for i in range(0,len(text),n):
                if m=='slow':time.sleep(2)
                s.w({'message':{'content':text[i:i+n]}})
            s.w({'done':True,'prompt_eval_count':1,'eval_count':40,'eval_duration':2_000_000_000,'load_duration':1_500_000_000})
        except Exception:pass
o=ThreadingHTTPServer(('localhost',11434),O);threading.Thread(target=o.serve_forever,daemon=True).start()
srv=subprocess.Popen(['python3','-m','http.server','8767','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(service_workers='block');g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.clock.install();g.goto('http://localhost:8767/')
    g.click('#bai');g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_selector('text=Diagnosi di')
    g.click('text=Diagnosi di');g.wait_for_selector('text=token al secondo');t=g.inner_text('#aiview');ok('diagnosi','20.0 token' in t and '25%' in t)
    g.click('#aiview >> text=Apri editor')
    def ask():
        g.keyboard.press('Control+k');g.keyboard.type('crea un file');g.keyboard.press('Enter')
    ask();g.wait_for_selector('text=Applica modifiche');q=bodies[-1];ok('parametri',q['think'] is False and q['format']=='json' and q['options']['num_ctx']==4096);g.click('text=Scarta')
    mode['m']='404';ask();g.wait_for_selector('#out >> text=non trovato in Ollama');ok('errore chiaro',1)
    mode['m']='slow';ask();g.wait_for_selector('#live');g.wait_for_timeout(2500);ok('testo in diretta',g.inner_text('#live'))
    g.wait_for_selector('text=Applica modifiche',timeout=30000);ok('lento completato',1);g.click('text=Scarta')
    mode['m']='silent';ask();g.wait_for_selector('#live');g.clock.run_for(5000);ok('attesa visibile','In attesa del modello' in g.inner_text('#live'))
    g.clock.run_for(700000);g.wait_for_selector('#out >> text=nessuna risposta per 600 secondi');ok('timeout sul silenzio',1)
    ok('nessun errore pagina',not E);b.close()
finally: srv.kill();o.shutdown()
