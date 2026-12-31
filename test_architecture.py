# Architecture Map: analizzatore vero nel browser, interfaccia, aggiornamento, errori, esportazione e AI.
import subprocess,time,json,re
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8774','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
asked=[]
def ollama(r):
    q=r.request;u=q.url
    if q.method=='OPTIONS':return r.fulfill(status=204,headers=H)
    if u.endswith('/api/tags'):return r.fulfill(json={'models':[{'name':'qwen3:4b','size':1}]},headers=H)
    if u.endswith('/api/show'):return r.fulfill(json={'capabilities':['completion'],'model_info':{'qwen3.context_length':40000}},headers=H)
    asked.append(q.post_data_json)
    ans=json.dumps({'note':'VERIFICATO: main importa util. IPOTESI: nessuna.','files':[{'name':'ARCHITECTURE.md','content':'# Architettura'},{'name':'main.js','content':'rotto'}]})
    r.fulfill(body=json.dumps({'message':{'content':ans}})+'\n'+json.dumps({'done':True})+'\n',headers=H)
FILES={
 'index.html':'<link rel="stylesheet" href="css/stile.css">\n<script type="module" src="main.js"></script>\n',
 'css/stile.css':'body{color:red}\n',
 'main.js':"import {somma} from './lib/util.js';\nimport React from 'react';\n\nfunction avvia() {\n  return somma(1, 2);\n}\navvia();\n",
 'lib/util.js':"export function somma(a, b) {\n  return a + b;\n}\nexport class Conto {\n  totale() { return somma(1, 1); }\n}\n",
 'lib/vecchio.js':'export const x = 1;\n',
 'package.json':'{"dependencies":{"react":"^18.2.0"}}',
 'note.py':'print(1)\n','node_modules/a/b.js':'1'}
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1360,'height':820},accept_downloads=True);g=c.new_page();E=[]
    # L'avviso di Monaco con 500 file aperti come modelli non riguarda la mappa.
    g.on('pageerror',lambda e:'potential listener LEAK' in str(e) or E.append(str(e)))
    c.route('http://localhost:11434/**',ollama);c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8774/');g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda:json.loads(g.evaluate('localStorage.lime'))
    def load(files):
        g.evaluate("""f=>{const d=JSON.parse(localStorage.lime);Object.assign(d,{files:f,open:Object.keys(f).slice(0,1),active:Object.keys(f)[0]||'',autos:[],snaps:[]});localStorage.lime=JSON.stringify(d)}""",files)
        g.reload();g.wait_for_selector('#views')
    nav=lambda:g.click('#views >> text=Architecture Map')
    stat=lambda name:g.locator('.stat',has=g.locator(f'small:text-is("{name}")')).locator('b').inner_text()
    wait_stat=lambda name,v:g.wait_for_function("([n,v])=>[...document.querySelectorAll('.stat')].some(s=>s.querySelector('small').textContent===n&&s.querySelector('b').textContent===v)",arg=[name,str(v)],timeout=15000)
    find=lambda q:(g.fill('.arch-side input[type=search]',q),g.wait_for_timeout(200))
    def select(q,text=None):
        find(q);g.locator('.arch-results button',has_text=text or q).first.click();g.wait_for_selector(f'.arch-details h3:text-is("{text or q}")')
    detail=lambda:g.inner_text('.arch-details')
    nodes=lambda:g.inner_text('.arch-results')
    def mode(m):g.click(f'.arch-modes >> text="{m}"');g.wait_for_timeout(700)
    # I comandi stanno in menu: cambia solo il modo di raggiungerli.
    def pick(name,target):
        g.click(f'.arch-tools [data-menu="{name}"]');g.click(target);g.keyboard.press('Escape') if g.locator('.menu-pop:visible').count() else None
    def choice(group,value):pick('Vista',f'[aria-label="{group}"] [data-value="{value}"]')
    def export(kind):
        with g.expect_download() as d:pick('Esporta',f'[data-export="{kind}"]')
        return open(d.value.path(),'rb').read()

    load(FILES);nav()
    ok('schermata iniziale',g.inner_text('.arch-cover h2')=='Architecture Map' and 'Visualizza e comprendi' in g.inner_text('.arch-cover') and g.locator('#work>section').is_hidden())
    before=S()['files']
    g.click('.arch-cover button:text("Analyze Project")');wait_stat('File',7)
    ok('statistiche reali',[stat(n) for n in ['Cartelle','Funzioni','Classi','Dipendenze','Cicli']]==['2','3','1','1','0'])
    ok('esclusioni','1 esclusi' in g.inner_text('.arch-status'))
    ok('mappa disegnata',g.evaluate("(()=>{const c=document.querySelector('.arch-stage canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n})()")>500)
    select('main.js');t=detail()
    ok('dettagli file',all(x in t for x in ['JavaScript','Righe','avvia:4','lib/util.js:1','react','index.html','Punto di ingresso']))
    select('somma');t=detail();ok('dettagli funzione',all(x in t for x in ['lib/util.js','a, b','avvia · main.js','totale · lib/util.js']))
    g.click('.arch-details >> text=Apri nell’Editor');g.wait_for_timeout(600)
    ok('apre il file giusto',S()['active']=='lib/util.js' and g.locator('#work>section').is_visible() and g.locator('#arch').is_hidden())
    g.keyboard.type('zzz');g.wait_for_timeout(200);ok('posizionato sulla riga',S()['files']['lib/util.js'].startswith('zzz\n'));g.keyboard.press('Control+z')
    nav();select('react');ok('dettagli dipendenza','^18.2.0' in detail() and 'main.js' in detail())
    select('vecchio.js');ok('file inutilizzato segnalato come ipotesi','Potenzialmente inutilizzato' in detail())
    g.click('.arch-details button:text-is("×")');ok('pannello chiuso',g.locator('.arch-details').is_hidden())
    find('nonesiste');ok('nessun risultato','Nessun risultato' in nodes());find('')

    for m in ['Overview','File Map','Function Map','Dependency Map','Component Map','Entry Points']:
        mode(m);ok('modalità '+m,g.locator('.arch-cover').is_hidden() and g.locator('.arch-modes .on').inner_text()==m)
    # Filtri: l'esportazione JSON è di tutto, quella SVG della vista filtrata.
    mode('File Map');ok('svg con dipendenza','>react<' in export('svg').decode())
    g.click('.arch-side summary:text("Tipo di nodo")');g.click('.arch-side label:has-text("Dipendenze esterne")');g.wait_for_timeout(500)
    ok('filtro per tipo','>react<' not in export('svg').decode());g.click('.arch-side label:has-text("Dipendenze esterne")')
    g.select_option('.arch-side [aria-label="Cartella"]','lib');g.wait_for_timeout(500);s=export('svg').decode();ok('filtro per cartella','>util.js<' in s and '>main.js<' not in s)
    g.select_option('.arch-side [aria-label="Cartella"]','')
    g.click('.arch-side summary:text("Linguaggio")');g.click('.arch-side label:has-text("CSS")');g.wait_for_timeout(500);ok('filtro per linguaggio','>stile.css<' not in export('svg').decode());g.click('.arch-side label:has-text("CSS")')
    g.select_option('.arch-side [aria-label="Dipendenze"]','external');g.wait_for_timeout(500);s=export('svg').decode();ok('solo esterne','>react<' in s and '>util.js<' not in s)
    g.select_option('.arch-side [aria-label="Dipendenze"]','all')

    j=json.loads(export('json'));ok('json',j['format']=='lime-architecture' and j['stats']['files']==7 and j['project'] and any(e['type']=='call' for e in j['edges']) and any(n['id']=='ext:react' for n in j['nodes']))
    md=export('md').decode();ok('markdown','# Architettura di' in md and '`lib/util.js`' in md and 'Limiti dell’analisi' in md)
    png=export('png');ok('png',png[:8]==b'\x89PNG\r\n\x1a\n' and len(png)>3000)
    ok('il progetto non cambia',S()['files']==before)

    # Interazione: zoom, trascinamento, mini-mappa, adatta, reset.
    shot=lambda:g.evaluate("document.querySelector('.arch-stage canvas').toDataURL()")
    g.wait_for_timeout(500);a=shot();g.click('[aria-label="Ingrandisci"]');g.wait_for_timeout(200);z=shot();ok('zoom',z!=a)
    box=g.locator('.arch-stage canvas').first.bounding_box();g.mouse.move(box['x']+30,box['y']+box['height']-80);g.mouse.down();g.mouse.move(box['x']+160,box['y']+box['height']-140,steps=5);g.mouse.up();g.wait_for_timeout(200);ok('panoramica',shot()!=z)
    g.click('text="Adatta"');g.wait_for_timeout(200);ok('adatta',shot()==a)
    g.mouse.move(box['x']+200,box['y']+200);g.mouse.wheel(0,-400);g.wait_for_timeout(200);w=shot();g.click('.arch-mini',position={'x':10,'y':10});g.wait_for_timeout(200);ok('mini-mappa',shot()!=w)
    pick('Vista','.menu-pop button:text-is("Reset")');g.wait_for_timeout(900);ok('reset',g.locator('.arch-cover').is_hidden())

    # Aggiornamento automatico: modifica, nuovo file, rinomina, eliminazione, ciclo.
    g.click('#views >> text=Explorer');g.click('#side button:text-is("main.js")');g.click('#ed .view-lines');g.keyboard.press('Control+End');g.keyboard.type('\nfunction nuova() {}')
    nav();wait_stat('Funzioni',4);ok('modifica aggiornata','1 file riletti' in g.inner_text('.arch-status'))
    g.click('#views >> text=Explorer');g.click('#side button:text="Nuovo file"') if False else g.click('#side button:has-text("Nuovo file")');g.fill('dialog input','extra.js');g.click('dialog button:has-text("Crea file")')
    nav();wait_stat('File',8);ok('file creato',1)
    def term(cmd):
        g.click('#views >> text=Explorer');g.click('#btabs >> text=Terminale');g.fill('#cli',cmd);g.press('#cli','Enter');g.wait_for_timeout(200)
    term('mv extra.js rinominato.js');nav();g.wait_for_timeout(1200);find('rinominato');ok('file rinominato','rinominato.js' in nodes());find('extra.js');ok('vecchio nome sparito','Nessun risultato' in nodes());find('')
    term('rm rinominato.js')
    if g.locator('dialog[open]').count():g.click('dialog button:has-text("Conferma")')
    nav();wait_stat('File',7);ok('file eliminato',1)
    g.click('#views >> text=Explorer');g.click('#side button:text-is("lib/util.js")');g.click('#ed .view-lines');g.keyboard.press('Control+Home');g.keyboard.type("import '../main.js';\n")
    nav();wait_stat('Cicli',1);ok('ciclo rilevato',1)
    g.locator('.stat.bad').click();g.wait_for_timeout(900);s=export('svg').decode();ok('solo il ciclo','>main.js<' in s and '>util.js<' in s and '>react<' not in s);g.locator('.stat.bad').click()
    pick('Analisi','#arch-refresh');g.wait_for_function("document.querySelector('.arch-status').textContent.includes('7 file riletti')");ok('aggiorna analisi',1)

    # AI: riceve i dati della mappa, non il codice; le modifiche restano da approvare.
    g.click('#bai');g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_timeout(1500);g.click('#aiview >> text=Apri editor');g.select_option('#model','ollama|qwen3:4b')
    nav();snapshot=S()['files'];pick('AI','.menu-pop button:text-is("Generate Architecture Documentation")');g.wait_for_selector('.arch-details >> text=Rivedi e approva le modifiche')
    prompt=json.dumps(asked[-1],ensure_ascii=False)
    ok('ai riceve i dati',all(x in prompt for x in ['dipendenzeCircolariVerificate','lib/util.js','VERIFICATO']) and 'return a + b' not in prompt)
    ok('niente modifiche senza approvazione',S()['files']==snapshot)
    g.click('text=Rivedi e approva le modifiche');g.click('text=Applica modifiche');ok('documento creato, codice intatto',S()['files']['ARCHITECTURE.md']=='# Architettura' and S()['files']['main.js']==snapshot['main.js'])

    # Analisi avanzata: salute, problemi, impatto, percorsi, navigazione, confronto, AI ed esportazioni.
    nav();wait_stat('File',8);g.wait_for_timeout(600);mode('Overview')
    panel=lambda k:(pick('Analisi',f'[data-panel="{k}"]'),g.wait_for_timeout(200))
    panel('health');ok('salute con formule',re.search(r'\d+ / 100',detail()) and 'Dipendenze circolari' in detail() and 'Architecture Health Score' in detail())
    g.click('.arch-details summary:has-text("Dipendenze circolari")');ok('formula visibile','Formula:' in detail())
    panel('issues');ok('problemi con soluzione','Dipendenze circolari' in detail());g.click('.arch-details summary:has-text("Dipendenze circolari")');ok('priorità e soluzione','Soluzione:' in detail() and 'Alta' in detail())
    mode('File Map');select('util.js');panel('impact');ok('impatto dimostrabile','Impatto dimostrabile' in detail() and 'main.js' in detail())
    g.click('.arch-details >> text=Evidenzia sulla mappa');ok('briciole','util.js' in g.inner_text('.arch-crumbs'))
    g.click('.arch-details [data-tab="details"]');select('main.js');ok('indietro attivo',g.locator('.arch-tools [aria-label="Indietro"]').is_enabled());g.click('[aria-label="Indietro"]');g.wait_for_timeout(300);ok('indietro','util.js' in g.inner_text('.arch-crumbs'));g.click('[aria-label="Avanti"]');g.wait_for_timeout(300);ok('avanti','main.js' in g.inner_text('.arch-crumbs'))
    g.click('.arch-details [data-tab="details"]');select('util.js');g.click('.arch-details >> text=Percorso da qui verso…');find('main.js');g.locator('.arch-results button',has_text='main.js').first.click();g.wait_for_selector('.arch-details >> text=Percorso tra i due');ok('percorso tra due elementi','Il primo dipende dal secondo' in detail() and 'Percorso certo' in detail())
    g.click('.arch-stage canvas >> nth=0',position={'x':3,'y':300});g.wait_for_timeout(300)
    for k in ['columns','radial','grid','force','auto']:
        choice('Disposizione','layers' if k=='columns' else k);g.wait_for_timeout(500)
    ok('disposizioni',g.locator('.arch-cover').is_hidden())
    for k in ['complexity','coupling','shared','libs','type']:choice('Colora per',k)
    ok('colori',1)
    select('util.js');choice('Mostra attorno alla selezione','1');g.wait_for_timeout(600);ok('vicinato',"attorno alla selezione" in g.inner_text('.arch-note'));choice('Mostra attorno alla selezione','0');g.wait_for_timeout(500)
    g.click('.arch-legend summary');g.click('.arch-legend button:text-is("Dipendenze esterne")');g.wait_for_timeout(500);ok('legenda interattiva','>react<' not in export('svg').decode());g.click('.arch-legend button:text-is("Dipendenze esterne")');g.wait_for_timeout(500)
    html=export('html').decode();ok('report html','<!doctype html>' in html and 'Criticità' in html and '<svg' in html and 'lib/util.js' in html)
    (lambda p:(p.set_content(html),p.fill('#q','util'),ok('report navigabile',1<p.locator('#t tr:visible').count()<p.locator('#t tr').count()),p.close()))(c.new_page())
    ok('mermaid',export('mmd').decode().startswith('flowchart LR'))
    ok('criticità',export('issues').decode().startswith('# Criticità'))
    ok('vista filtrata',json.loads(export('jsonv'))['filtered'] and '# Architettura' in export('mdv').decode())
    g.evaluate("window.__printed=0;new MutationObserver(m=>{for(const r of m)for(const n of r.addedNodes)if(n.title==='Stampa del report')window.__printed++}).observe(document.body,{childList:true})")
    pick('Esporta','[data-export="pdf"]');g.wait_for_timeout(500);ok('pdf via stampa',g.evaluate('window.__printed')==1)
    # Confronto: fotografia, modifica, confronto.
    panel('compare');g.click('.arch-details >> text=Fotografa ora');g.wait_for_timeout(300)
    term('touch nuovo.js');nav();wait_stat('File',9);g.wait_for_timeout(500);panel('compare') if not g.locator('.arch-details >> text=Architecture Comparison').is_visible() else None
    g.click('.arch-details button:text-is("Confronta ora")');g.wait_for_selector('.arch-details >> text=File aggiunti');ok('confronto','File aggiunti (1)' in detail())
    with g.expect_download() as dl:g.click('.arch-details >> text=Scarica il report del confronto')
    ok('report confronto','nuovo.js' in open(dl.value.path(),encoding='utf-8').read())
    # AI: domanda libera con risposta dentro la mappa.
    mode('File Map');select('util.js');g.click('.arch-details [data-tab="ai"]');g.fill('[aria-label="Domanda all’assistente"]','Perché util è importante?');g.click('.arch-details button:text-is("Chiedi")')
    g.wait_for_selector('.arch-details pre');prompt=json.dumps(asked[-1],ensure_ascii=False);ok('domanda con contesto',all(x in prompt for x in ['Perché util','elementoSelezionato','dipendentiCerti','salute']) and 'return a + b' not in prompt)
    # Controllo versioni: solo su richiesta, con un registro finto.
    seen=[]
    def registry(route):
        seen.append(route.request.url);route.fulfill(status=200,headers={'access-control-allow-origin':'*'},content_type='application/json',body='{"version":"19.0.0"}')
    g.route('https://registry.npmjs.org/**',registry);panel('issues');ok('npm non contattato da solo',not seen);g.click('.arch-details >> text=Controlla versioni su npm');g.wait_for_selector('.arch-details >> text=ultima 19.0.0');ok('versioni controllate',len(seen)==1 and 'indietro di 1' in detail())
    g.click('.arch-details button:text-is("×")')

    # Cache dopo il riavvio, offline compreso.
    g.reload();g.wait_for_selector('#views');nav();wait_stat('File',9);g.wait_for_timeout(500)
    ok('cache riusata',re.search(r'[01] file riletti, [789] dalla cache',g.inner_text('.arch-status')))
    g.wait_for_timeout(500);c.set_offline(True);g.reload();g.wait_for_selector('#views');nav();wait_stat('File',9);ok('funziona offline',1);c.set_offline(False)

    # Errori e casi limite.
    load({'rotto.js':'function (','solo.js':'const a = 1'});nav();wait_stat('File',2);select('rotto.js');ok('errore di parsing mostrato','Errore riga 1' in detail() and '1 con errori' in g.inner_text('.arch-status'))
    mode('Dependency Map');ok('nessuna relazione',g.locator('.arch-cover').is_visible() and 'Nessuna relazione' in g.inner_text('.arch-cover'))
    load({'a.rb':'x=1'});nav();g.wait_for_selector('.arch-cover >> text=Nessun file supportato');ok('nessun file supportato',1)
    load({});nav();g.wait_for_selector('.arch-cover >> text=Progetto vuoto');ok('progetto vuoto',1)
    # Progetto nuovo: parte dalla schermata iniziale, senza dati del precedente.
    g.select_option('#project','+new');g.fill('dialog input','Altro');g.click('dialog button:has-text("Crea progetto")');nav();g.wait_for_timeout(1500)
    t=g.inner_text('#arch');ok('progetto separato','rotto.js' not in t)
    # Molti file: avanzamento, interruzione, e la pagina resta usabile.
    big={f'm/f{i}.js':''.join(f'export function f{k}(x){{ return x+{k} }}\n' for k in range(150)) for i in range(500)}
    g.select_option('#project','+new');g.fill('dialog input','Grande');g.click('dialog button:has-text("Crea progetto")')
    d=S();d['files']=big;d['open']=[];d['active']='';d['snaps']=[];d['set'].pop('archDone',None);g.evaluate('d=>localStorage.lime=JSON.stringify(d)',d);g.reload();g.wait_for_selector('#views');nav()
    g.click('.arch-cover button:text("Analyze Project")');g.wait_for_selector('.arch-cover progress');g.click('.arch-cover button:text("Interrompi")');g.wait_for_selector('.arch-cover >> text=Analisi interrotta');ok('analisi interrotta',1)
    g.click('.arch-cover button:text("Analyze Project")');wait_stat('File',500);g.wait_for_timeout(1500);ok('progetto grande',stat('Funzioni')=='75000')
    mode('Function Map');g.wait_for_selector('.arch-note >> text=Mostrati 1500',timeout=60000);ok('vista limitata',1)
    # Schermo stretto.
    g.set_viewport_size({'width':390,'height':780});g.wait_for_timeout(300);mode('Overview');ok('layout stretto',g.evaluate('document.documentElement.scrollWidth')<=390 and g.locator('.arch-stage').bounding_box()['height']>200)
    print('errori',E);ok('nessun errore di pagina',not E)
    print('TUTTO OK')
finally:srv.kill()
