# Lavagna delle AI nel browser: modelli finti (nessuno viene chiamato), blocchi, frecce, controlli, schemi e copie.
import subprocess,time,json,threading,os,tempfile
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
posts=[]
KEYTXT='sk-proj-'+'A'*40
class O(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def head(s):
        s.send_response(200)
        for k in ['Origin','Headers','Methods']:s.send_header('Access-Control-Allow-'+k,'*')
        s.end_headers()
    def do_OPTIONS(s):s.head()
    def do_GET(s):
        s.head()
        s.wfile.write(json.dumps({'models':[{'name':'qwen:4b','size':3},{'name':'gemma:2b','size':3}]} if s.path=='/api/tags' else {'data':[{'id':'finto'}]} if s.path=='/v1/models' else {}).encode())
    def do_POST(s):
        b=s.rfile.read(int(s.headers['content-length']));s.head()
        if s.path=='/api/show':return s.wfile.write(b'{"capabilities":["completion"]}')
        posts.append(s.path);s.wfile.write(b'{}')
o=ThreadingHTTPServer(('localhost',11434),O);threading.Thread(target=o.serve_forever,daemon=True).start()
srv=subprocess.Popen(['python3','-m','http.server','8829','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']);c=b.new_context(service_workers='block',viewport={'width':1400,'height':850},accept_downloads=True);g=c.new_page();E=[]
    g.on('pageerror',lambda e:None if str(e)=='Canceled' else E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8829/');g.wait_for_selector('#ed.mon .view-lines')
    data=lambda:json.loads(g.evaluate('localStorage.lime'))
    def reload():g.reload();g.wait_for_selector('#ed.mon .view-lines')
    g.click('#bai');g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_selector('text=Diagnosi di');g.click('#aiview >> text=Apri editor')
    g.evaluate("()=>{const d=JSON.parse(localStorage.lime);d.ai.providers.push({id:'custom',type:'custom',name:'Nuvola',endpoint:'http://localhost:11434/v1',model:'finto',models:[{id:'finto'}],status:'ok'});localStorage.lime=JSON.stringify(d)}");reload()
    def board():
        d=data()['boards'];return d['all'][d['now']]
    def open_():g.click('#btabs button:text-is("Collaborazione")');g.click('#out button:text-is("Lavagna a blocchi")');g.wait_for_selector('#board .bd-node')
    nodes=lambda:g.locator('#board .bd-node');node=lambda name:g.locator('#board .bd-node',has=g.locator(f'b:text-is("{name}")'))
    panel=lambda:g.locator('.bd-panel').inner_text()
    bar=lambda t:g.click(f'.bd-bar button:text-is("{t}")')
    def checks():
        if g.locator('.bd-panel >> text=Controlli dello schema').count():g.click('.bd-panel >> text=Controlli dello schema')
        return panel()
    def drag(a,x,y):
        g.mouse.move(*a);g.mouse.down();g.mouse.move(x,y,steps=8);g.mouse.up();g.wait_for_timeout(150)
    mid=lambda l:(lambda r:(r['x']+r['width']/2,r['y']+r['height']/2))(l.bounding_box())
    g.click('#btabs button:text-is("Collaborazione")') if g.locator('#btabs button:text-is("Collaborazione")').count() else g.evaluate("0")
    g.keyboard.press('Control+k');g.keyboard.type('Lavagna delle AI');g.keyboard.press('Enter');g.wait_for_selector('#board .bd-node')
    ok('si apre dai comandi, con uno schema pronto',nodes().count()==5 and g.locator('.bd-edge').count()==4)
    ok('senza modelli e richiesta dice cosa manca','La Richiesta è vuota' in panel() and 'non ha un modello' in panel())
    bar('▶ Avvia');g.wait_for_timeout(300);ok('uno schema incompleto non parte',not g.locator('#dlg[open]').count() and 'Lo schema non è pronto' in g.inner_text('#toasts'))
    g.screenshot(path='/tmp/lavagna-vuota.png')

    # --- richiesta, modelli, ruoli ---
    nodes().first.click();g.fill('[aria-label="La tua richiesta"]','Aggiungi la media');ok('la richiesta si salva mentre scrivo',board()['request']=='Aggiungi la media')
    def model(name,m):
        node(name).click();opts=g.eval_on_selector('[aria-label="Modello del blocco"]',"s=>[...s.options].map(o=>o.value)");g.select_option('[aria-label="Modello del blocco"]',[v for v in opts if v.endswith('|'+m)][0])
    model('Ragiona','qwen:4b');model('Programma','finto');model('Controlla','gemma:2b');model('Risponde','qwen:4b')
    ok('ogni blocco dice LOCALE o ONLINE',node('Programma').inner_text().count('ONLINE')==1 and 'LOCALE' in node('Ragiona').inner_text())
    t=checks();ok('schema pronto','✓ Lo schema è pronto' in t)
    ok('ordine, chiamate e token','1. Ragiona' in t and '4. Risponde' in t and 'al massimo 8' in t and 'token' in t)
    ok('dice cosa va online e avvisa sui modelli locali','Ai servizi online (Programma)' in t and 'main.js' in t and 'può arrivare anche ai servizi online' in t)
    node('Ragiona').click();g.fill('[aria-label="Nome del blocco"]','Il capo');g.fill('[aria-label="Istruzioni per questo blocco"]','Pensa bene. '+KEYTXT);g.click('[aria-label="Ruolo del blocco"]');g.wait_for_timeout(200)
    ok('nome e istruzioni si salvano',board()['nodes'][0]['name']=='Il capo' and node('Il capo').count()==1)
    ok('una chiave scritta nelle istruzioni non resta salvata',KEYTXT not in json.dumps(data()['boards']) and '***' in board()['nodes'][0]['note'])
    g.select_option('[aria-label="File che può vedere"]','some');g.check('.bd-files label:has-text("index.html") input');ok('scelgo quali file vede',board()['nodes'][0]['files']==['index.html'])

    # --- spostare, collegare, eliminare ---
    before=board()['nodes'][0];x,y=mid(node('Il capo'));drag((x,y),x+60,y+200);after=board()['nodes'][0]
    ok('i blocchi si trascinano e si allineano alla griglia',after['y']>before['y']+100 and after['x']%20==0 and after['y']%20==0)
    bar('↶');ok('Annulla rimette a posto',board()['nodes'][0]['y']==before['y']);bar('↷');ok('Ripeti',board()['nodes'][0]['y']==after['y']);bar('↶')
    g.select_option('[aria-label="Aggiungi blocco"]','custom');ok('aggiungo un blocco',nodes().count()==6)
    n=len(board()['edges']);port=node('Programma').locator('.bd-port');x,y=mid(node('Personalizzato'));drag(mid(port),x,y);g.wait_for_selector('#dlg[open]')
    ok('trascinando il pallino chiede il tipo di freccia',all(k in g.inner_text('#dlg') for k in ['passa il lavoro','controllato da','consulta']))
    g.click('#dlg button:has-text("consulta")');ok('collegati',len(board()['edges'])==n+1 and board()['edges'][-1]['type']=='consult')
    model('Personalizzato','qwen:4b');ok('di nuovo tutto a posto','✓' in checks())
    g.screenshot(path='/tmp/lavagna.png')
    g.locator('.bd-edge[data-edge="n2>n3"] text').click();g.select_option('[aria-label="Giri di correzione"]','1')
    ok('scelgo i giri di un controllo',[e for e in board()['edges'] if e['type']=='check'][0]['rounds']==1)
    t=checks();ok('i conti cambiano (consulto compreso)','al massimo 8' in t)
    node('Risponde').click();g.select_option('[aria-label="Collega a"]','n1');g.select_option('[aria-label="Tipo di collegamento"]','pass');g.click('.bd-panel button:text-is("Collega")')
    g.wait_for_timeout(200);ok('chi risponde non passa il lavoro, e lo spiega','Chi risponde è l’ultimo' in g.inner_text('#toasts'))
    node('Programma').click();g.select_option('[aria-label="Collega a"]','n1');g.click('.bd-panel button:text-is("Collega")')
    ok('un cerchio senza limite viene segnalato','cerchio' in checks())
    g.keyboard.press('Control+z');ok('Ctrl+Z',('cerchio' not in checks()))
    node('Personalizzato').click();bar('Duplica');ok('duplica il blocco',nodes().count()==7 and 'scollegato' in checks())
    node('Personalizzato 2').click();g.keyboard.press('Delete');ok('Canc elimina il blocco',nodes().count()==6)
    node('Personalizzato').click();x0=[n for n in board()['nodes'] if n['name']=='Personalizzato'][0]['x'];g.keyboard.press('ArrowRight');g.keyboard.press('Shift+ArrowRight')
    ok('le frecce della tastiera spostano',[n for n in board()['nodes'] if n['name']=='Personalizzato'][0]['x']==x0+120)
    for i in range(4):g.select_option('[aria-label="Aggiungi blocco"]','reason')
    ok('al massimo 8 blocchi AI',len(board()['nodes'])==8)
    for i in range(3):bar('↶')
    bar('Allinea');t=[(n['x'],n['y']) for n in board()['nodes']];ok('Allinea non sovrappone i blocchi',all(abs(a[0]-d[0])>=190 or abs(a[1]-d[1])>=86 for i,a in enumerate(t) for d in t[i+1:]))

    # --- vista ---
    tr=lambda:g.eval_on_selector('.bd-world','e=>e.style.transform')
    a=tr();bar('+');ok('zoom',tr()!=a);g.mouse.move(700,500);a=tr();g.mouse.wheel(0,200);g.wait_for_timeout(100);ok('anche con la rotella',tr()!=a)
    s=g.locator('.bd-stage').bounding_box();a=tr();drag((s['x']+30,s['y']+30),s['x']+130,s['y']+90);ok('trascinando lo sfondo si sposta la vista',tr()!=a)
    a=tr();g.locator('.bd-mini').click(position={'x':20,'y':20});ok('la minimappa porta dove clicco',tr()!=a)
    bar('Adatta');r=[nodes().nth(i).bounding_box() for i in range(nodes().count())];ok('Adatta mostra tutto',all(q['x']>=s['x'] and q['x']+q['width']<=s['x']+s['width']+1 for q in r))

    # --- schemi, esporta e importa ---
    bar('Nuovo');g.select_option('#dlg select','Due proposte e un giudice');g.fill('#dlg input','Giuria');g.click('#dlg >> text=OK')
    ok('nuovo schema da modello',data()['boards']['now']=='Giuria' and node('Giudice').count()==1 and len(data()['boards']['all'])==2)
    bar('Nuovo');g.select_option('#dlg select','');g.fill('#dlg input','Giuria');g.click('#dlg >> text=OK');ok('lavagna vuota, senza doppioni nel nome',data()['boards']['now']=='Giuria 2' and nodes().count()==1 and 'La lavagna è vuota' in panel())
    bar('Elimina schema');g.click('#dlg >> text=Conferma');ok('elimina con conferma',len(data()['boards']['all'])==2)
    g.select_option('.bd-bar [aria-label="Schema"]','Il mio schema');ok('torno al primo',node('Il capo').count()==1)
    with g.expect_download() as d:bar('Esporta')
    f=os.path.join(tempfile.gettempdir(),'schema-prova.json');d.value.save_as(f);x=json.load(open(f))
    ok('esporta senza chiavi',x['limeBoard']==1 and len(x['nodes'])==5 and KEYTXT not in open(f).read())
    g.set_input_files('#bd-import',f);g.wait_for_timeout(400);ok('importa come schema nuovo',data()['boards']['now']=='Il mio schema 2' and len(board()['edges'])==len(x['edges']))
    x['nodes'][0]['name']='<img src=x onerror=alert(1)>';x['nodes'][0]['note']=KEYTXT;json.dump(x,open(f,'w'));g.set_input_files('#bd-import',f);g.wait_for_timeout(400)
    ok('uno schema ostile entra pulito',g.locator('#board img').count()==0 and KEYTXT not in json.dumps(data()['boards']))
    open(f,'w').write('ciao');g.set_input_files('#bd-import',f);g.wait_for_timeout(300);ok('un file qualsiasi è rifiutato','non è uno schema' in g.inner_text('#toasts'))

    # --- resta dopo il riavvio, nel suo progetto, e nella copia di tutto ---
    bar('Chiudi');ok('si chiude',not g.is_visible('#board'));reload();open_();ok('dopo il riavvio è ancora lì',len(data()['boards']['all'])==4)
    bar('Chiudi');g.select_option('#project','+new');g.fill('#dlg input','Altro');g.click('#dlg >> text=Crea progetto');g.wait_for_timeout(600)
    ok('ogni progetto ha i suoi schemi',not data().get('boards'))
    g.click('#bapp')
    with g.expect_download() as d:g.click('#dlg >> text=Salva una copia di tutto')
    d.value.save_as(f);raw=open(f).read();x=json.loads(raw);first=[q for q in x['projects'] if q['name']=='Il mio progetto'][0]
    ok('gli schemi sono nella copia, senza chiavi',len(first['boards']['all'])==4 and KEYTXT not in raw)
    if g.locator('#dlg[open]').count():g.keyboard.press('Escape')
    g.set_input_files('input[type=file][accept*=".json"]:not(#bd-import)',f) if g.locator('input[type=file]:not(#bd-import)').count() else None
    if not g.locator('input[type=file]:not(#bd-import)').count():
        g.click('#bapp')
        with g.expect_file_chooser() as fc:g.click('#dlg >> text=Ripristina una copia')
        fc.value.set_files(f)
    g.wait_for_selector('#toasts >> text=Ripristinati',timeout=20000)
    back=[q for q in data()['projects'].values() if q['name']=='Il mio progetto 2']
    ok('e tornano col ripristino',len(back)==1 and len(back[0]['data']['boards']['all'])==4)
    ok('nessuna AI è stata chiamata',posts==[])
    # --- schermo stretto ---
    g.set_viewport_size({'width':420,'height':780});g.keyboard.press('Escape');g.select_option('#project',[v for v in g.eval_on_selector('#project',"s=>[...s.options].filter(o=>o.text==='Il mio progetto').map(o=>o.value)")][0]);g.wait_for_timeout(600);open_();bar('Adatta')
    ok('su schermo stretto il pannello va sotto',g.locator('.bd-panel').bounding_box()['y']>g.locator('.bd-stage').bounding_box()['y']+100);g.screenshot(path='/tmp/lavagna-stretta.png')
    ok('nessun errore',not E) if not E else (print(E),ok('nessun errore',False))
    b.close()
finally:
    srv.kill();o.shutdown()
