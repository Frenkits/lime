# Developer Studio: modelli, intestazione, controllo, prova su una copia, anteprima, pacchetto e documentazione.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8792','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800},accept_downloads=True);g=c.new_page();E=[];net=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort());g.on('request',lambda r:net.append(r.url))
    g.goto('http://localhost:8792/');g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    page=lambda:g.text_content('#pcenter .pc-main')
    click=lambda t:g.click('#pcenter button:text-is("'+t+'")')
    def studio():
        if not g.locator('#pcenter:not([hidden])').count():g.click('#views >> text=Plugin');g.click('#side button:has-text("Apri Plugin Center")')
        g.click('#pcenter .pc-nav button:text-is("Developer Studio")')
    def make(kind,name):
        g.select_option('#pcenter select[aria-label=Modello]',kind);g.fill('#pcenter input[aria-label="Nome del nuovo plugin"]',name);click('Crea')
    def tried(command='Avvia'):
        click('Prova “'+command+'”');g.wait_for_selector('#pcenter >> text=— ');g.wait_for_selector('#pcenter button:has-text("Prova “")');return page()
    studio();before=S()['files']
    for kind in ['Vuoto','Legge i file','Propone una modifica','Usa l’AI','Saluto (domanda e messaggio)']:
        make(kind,'Modello '+kind[:6]);click('Controlla');t=page();ok('modello valido e senza sospetti: '+kind,'Intestazione valida' in t and 'Problemi rilevati' not in t and 'Da correggere' not in t)

    # intestazione compilata dai campi
    make('Vuoto','Il mio Test');ok('file creato nel progetto','il-mio-test.plugin.js' in S()['files'])
    g.fill('#pcenter input[aria-label=Autore]','Ric */ furbo');g.fill('#pcenter input[aria-label=Versione]','due');click('Salva l’intestazione');ok('versione sbagliata: non salvata','Non salvata' in page() and 'due' not in S()['files']['il-mio-test.plugin.js'])
    g.fill('#pcenter input[aria-label=Versione]','1.2.0');g.check('#pcenter label:has-text("leggere i file") input');g.fill('#pcenter input[aria-label^="Motivo per “leggere"]','per prova');click('Salva l’intestazione')
    code=S()['files']['il-mio-test.plugin.js'];head=json.loads(code.split('lime-plugin ',1)[1].split(' */\n',1)[0])
    ok('intestazione salvata, il codice resta',head['version']=='1.2.0' and head['permissions']==['files:read'] and head['reasons']=={'files:read':'per prova'} and head['author']=='Ric */ furbo' and "lime.command" in code)
    click('Apri nell’editor');ok('si apre nell’editor',g.locator('#pcenter:not([hidden])').count()==0 and S()['active']=='il-mio-test.plugin.js')
    model=lambda:g.evaluate("limeMonaco.editor.getModels().find(m=>m.uri.path.endsWith('il-mio-test.plugin.js')).getValue()")
    studio();g.select_option('#pcenter select[aria-label="Plugin su cui lavori"]','il-mio-test.plugin.js');g.fill('#pcenter input[aria-label=Autore]','Ric');click('Salva l’intestazione');ok('l’editor mostra l’intestazione nuova','"author":"Ric"' in model() and model()==S()['files']['il-mio-test.plugin.js'])

    # prova su una copia
    studio();make('Propone una modifica','Commenta');snapshot=S()['files'];t=tried()
    ok('prova: vedo cosa cambierebbe','riuscito' in t and 'Proporrebbe: '+S()['active'] in t and 'Rivisto' in t and 'proporre nuovi file' in t)
    ok('prova: nel progetto non cambia niente',S()['files']==snapshot and not S().get('proposal') and not S().get('plugins'))
    make('Usa l’AI','Riassume');del net[:];t=tried();ok('AI finta','AI finta' in t and 'risposta finta' in t);ok('la prova non chiama nessun servizio',not [u for u in net if not u.startswith(('http://localhost:8792/','data:','blob:'))])
    def custom(body,perms=()):
        studio();make('Vuoto','Caso');name=g.input_value('#pcenter select[aria-label="Plugin su cui lavori"]')
        click('Apri nell’editor');code='/* lime-plugin '+json.dumps({'name':'Caso','permissions':list(perms),'commands':['Avvia','Due']})+" */\nlime.command('Avvia', async () => {\n"+body+"\n});\nlime.command('Due', async () => { await lime.ui.log('secondo') });\n"
        g.evaluate("([n,t])=>{const m=limeMonaco.editor.getModels().find(m=>m.uri.path.endsWith(n));m.setValue(t)}",[name,code]);g.wait_for_timeout(700);studio()
    custom("await lime.files.read('main.js')");t=tried();ok('permesso non dichiarato: errore chiaro','non riuscito' in t and 'permesso mancante: files:read' in t)
    custom("await lime.files.write('main.js','X');throw new Error('boom')",['files:write']);t=tried();ok('se fallisce non propone niente','boom' in t and 'Proporrebbe' not in t)
    click('Prova tutti');g.wait_for_selector('#pcenter >> text=secondo');ok('prova di tutti i comandi','✓ Due' in page() and '✗ Avvia' in page())
    custom("while(true){}");click('Prova “Avvia”');g.wait_for_selector('#pcenter button:text-is("Ferma la prova")');click('Ferma la prova');g.wait_for_selector('#pcenter >> text=fermato da te');ok('la prova si ferma',g.locator('iframe.plugin-box').count()==0)
    ok('file del progetto intatti',S()['files']['main.js']==before['main.js'])

    # anteprima, pacchetto, documentazione
    click('Anteprima dell’installazione');g.wait_for_selector('dialog[open] >> text=Analisi di sicurezza');g.click('dialog button:has-text("Annulla")');ok('anteprima senza installare',not S().get('plugins'))
    g.check('#pcenter label:has-text("Firma con la mia chiave") input')
    with g.expect_download() as d: click('Esporta pacchetto')
    pack=json.load(open(d.value.path()));ok('pacchetto firmato',pack['signature'] and d.value.suggested_filename=='caso-1.0.0.limeplugin')
    ok('documentazione',all(x in page() for x in ['INTESTAZIONE','lime.files.write','apiVersion','Niente internet']))
    with g.expect_download() as d: click('Scarica le definizioni (.d.ts)')
    ok('definizioni scaricate','declare const lime' in open(d.value.path()).read())

    # i due nuovi plugin AI del catalogo
    g.click('#pcenter .pc-nav button:text-is("Esplora")')
    for name in ['Genera test con AI','Traduci il codice con AI']:
        g.locator('#pcenter .pc-card',has=g.locator('b:text-is("'+name+'")')).locator('button:text-is("Installa")').click();ok(name+': installabile senza sospetti',g.locator('dialog button:has-text("Installa plugin")').is_enabled());g.click('dialog button:has-text("Annulla")')
    g.click('#pcenter .pc-nav button:text-is("Developer Studio")');g.set_viewport_size({'width':390,'height':760})
    ok('niente esce dai bordi',g.evaluate("(()=>{const m=document.querySelector('.pc-main');return m.scrollWidth<=m.clientWidth+1})()"))
    ok('nessun errore',not [x for x in E if x!='Canceled'] or print(E))
    b.close()
finally: srv.kill()
