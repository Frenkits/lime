# Interfaccia semplificata: ogni comando di prima c'è ancora, pannelli richiudibili, schermo piccolo.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8776','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1360,'height':820});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8776/');g.wait_for_selector('#ed.mon .monaco-editor')
    for i in ['bside','project','bsave','brun','model','bai','bcc','bapp','bcmd']:ok('in alto: '+i,g.locator('#'+i).is_visible())
    ok('aggiorna e auto presenti',g.locator('#bupd').count()==1 and g.locator('#routing').count()==1)
    views=['Explorer','Cerca','Architecture Map','Git','Automazioni','Snapshot','Plugin','Stile']
    for v in views:
        g.click(f'#views button:text-is("{v}")');ok('menu laterale: '+v,g.locator(f'#views button.on:text-is("{v}")').count()==1)
    g.click('#views button:text-is("Explorer")')
    ok('suggerimenti su ogni pulsante fisso',g.evaluate("[...document.querySelectorAll('header button,header select,#views button')].every(b=>b.title)"))
    for t in ['Console','Terminale','Problemi','Anteprima','Attività AI']:ok('pannello in basso: '+t,g.locator(f'#btabs button:text-is("{t}")').is_visible())
    h=g.locator('#ed').bounding_box()['height'];g.click('[aria-label="Chiudi il pannello"]');g.wait_for_timeout(200);ok('pannello chiuso, più spazio',g.locator('#ed').bounding_box()['height']>h+100 and g.locator('#out').is_hidden())
    g.reload();g.wait_for_selector('#ed.mon .monaco-editor');ok('scelta ricordata',g.locator('#out').is_hidden())
    g.click('#btabs button:text-is("Terminale")');ok('riaperto dalla scheda',g.locator('#cli').is_visible())
    g.click('[aria-label="Chiudi il pannello"]');g.click('#brun');g.wait_for_timeout(800);ok('si riapre quando c’è un risultato',g.locator('[aria-label="Chiudi il pannello"]').count()==1)
    g.click('#bside');ok('barra laterale nascosta',g.locator('aside').is_hidden());g.reload();g.wait_for_selector('#views',state='attached');ok('barra ricordata',g.locator('aside').is_hidden());g.click('#bside');ok('barra di nuovo visibile',g.locator('aside').is_visible())
    # Architecture Map: tutto ciò che c'era in barra, ora anche dentro i menu.
    g.click('#views button:text-is("Architecture Map")');g.click('.arch-cover button:text("Analyze Project")');g.wait_for_selector('.arch-stats .stat');g.wait_for_timeout(800)
    for m in ['Overview','File Map','Function Map','Dependency Map','Component Map','Entry Points']:ok('vista '+m,g.locator(f'.arch-modes button:text-is("{m}")').is_visible())
    for t in ['Adatta','Analyze with AI']:ok('in barra: '+t,g.locator(f'.arch-tools button:text-is("{t}")').is_visible())
    for a in ['Indietro','Avanti','Riduci','Ingrandisci']:ok('in barra: '+a,g.locator(f'.arch-tools [aria-label="{a}"]').is_visible())
    def inside(name):
        g.click(f'[data-menu="{name}"]');t=g.locator('.menu-pop:visible').inner_text();return t
    def has(name,items):
        t=inside(name);ok('menu '+name,all(i in t for i in items) or print([i for i in items if i not in t]));g.keyboard.press('Escape');ok('Esc chiude '+name,g.locator('.menu-pop:visible').count()==0)
    has('Vista',['Reset','Mostra tutto','Solo vicini diretti','Fino a 2 passi','Tutto il collegato','Automatica','Libera','A colonne','Radiale','Griglia per cartella','Tipo','Complessità','Accoppiamento','Condivisione','Librerie esterne'])
    has('Analisi',['Salute','Problemi','Impatto','Confronta','Aggiorna analisi'])
    has('AI',['Explain Architecture','Find Circular Dependencies','Analyze Project Structure','Suggest Improvements','Generate Architecture Documentation','Find Bottlenecks','Check SOLID Principles','Suggest Refactoring'])
    has('Esporta',['PNG (vista)','SVG (vista)','Mermaid','JSON (vista)','Markdown (vista)','JSON (tutto)','Documentazione Markdown (tutto)','Report HTML navigabile','Report PDF','Report criticità'])
    g.click('[data-menu="Vista"]');g.click('.arch-stage',position={'x':900,'y':450});ok('clic fuori chiude il menu',g.locator('.menu-pop:visible').count()==0)
    g.click('#arch-fold');ok('statistiche ridotte: restano cicli e salute',g.locator('.stat:visible').count()==2);g.click('#arch-fold');ok('statistiche intere',g.locator('.stat:visible').count()==9)
    # Schermo piccolo: la barra sta sopra il contenuto e si richiude dopo la scelta.
    g.set_viewport_size({'width':390,'height':780});g.wait_for_timeout(500)
    ok('barra chiusa da sola',g.locator('aside').is_hidden() and g.locator('#arch').bounding_box()['width']>=389)
    g.click('#bside');ok('barra sopra il contenuto',g.locator('aside').is_visible() and g.locator('#arch').bounding_box()['width']>=389)
    g.fill('.arch-side input[type=search]','util');g.click('#bside');g.click('#bside');g.click('#views button:text-is("Explorer")');ok('resta aperta per scegliere',g.locator('aside').is_visible())
    g.click('#side button:text-is("main.js")');ok('si chiude dopo la scelta',g.locator('aside').is_hidden() and g.locator('#ed').is_visible())
    g.click('#bside');g.click('#views button:text-is("Architecture Map")');ok('si chiude aprendo la mappa',g.locator('aside').is_hidden() and g.locator('#arch').is_visible())
    for name in ['Vista','Analisi','AI','Esporta']:
        g.click(f'[data-menu="{name}"]');r=g.locator('.menu-pop:visible').bounding_box();ok('menu '+name+' dentro lo schermo',r['x']>=0 and r['x']+r['width']<=390 and r['y']+r['height']<=780);g.keyboard.press('Escape')
    g.click('#bside');g.click('#views button:text-is("Explorer")');g.click('#side button:text-is("main.js")');r=g.locator('#btabs .fold').bounding_box();ok('freccia del pannello visibile',r['x']>=0 and r['x']+r['width']<=390)
    ok('niente scorrimento laterale',g.evaluate('document.documentElement.scrollWidth')<=390)
    print('errori',E);ok('nessun errore di pagina',not E)
    print('TUTTO OK')
finally:srv.kill()
