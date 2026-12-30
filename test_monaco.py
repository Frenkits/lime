import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8768','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));g.on('console',lambda m:m.type in('error','warning') and 'ERR_' not in m.text and E.append(m.text))
    c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8768/');g.wait_for_selector('#ed.mon .monaco-editor');ok('monaco caricato',1)
    g.evaluate('navigator.serviceWorker.ready')
    text=lambda:g.inner_text('#mon .view-lines').replace('\xa0',' ')
    ok('contenuto','function somma' in text())
    g.click('#mon .view-lines');g.keyboard.press('Control+End');g.keyboard.type('console.log(somme);');g.wait_for_timeout(300)
    ok('modifica salvata',g.evaluate("JSON.parse(localStorage.lime).files['main.js'].includes('somme')"))
    g.wait_for_selector('#mon .squiggly-error',timeout=20000);g.click('#btabs >> text=Problemi');ok('errore in tempo reale',g.locator('#out >> text=somme').count())
    g.click('#mon .view-lines');g.keyboard.press('Control+s');ok('ctrl+s',g.evaluate("JSON.parse(localStorage.lime).activity.some(a=>a.e==='file:saved')"))
    # Il Guardiano, dopo il salvataggio di un file con un errore, chiede prima di usare l'AI: si risponde di no.
    g.locator('dialog button:has-text("No, non ora")').click();ok('il Guardiano chiede prima di usare l’AI',1)
    g.keyboard.press('Control+k');ok('ctrl+k apre palette',g.locator('dialog[open] input').count());g.keyboard.press('Escape')
    g.click('#tabs >> text=index.html');g.wait_for_selector('#mon .view-lines:has-text("LIME")');ok('cambio scheda',1)
    g.click('#tabs >> text=main.js');g.wait_for_selector('#mon .view-lines:has-text("somme")');ok('ritorno',1)
    g.click('#views >> text=Snapshot');g.click('text=Crea snapshot')
    g.click('#btabs >> text=Terminale');g.fill('#cli','touch x.py');g.press('#cli','Enter');ok('file nuovo da terminale',g.evaluate("window.limeMonaco.editor.getModels().some(m=>m.uri.path==='/x.py'&&m.getLanguageId()==='python')"))
    g.fill('#cli','rm x.py');g.press('#cli','Enter');g.click('text=Conferma');ok('file eliminato',g.evaluate("!window.limeMonaco.editor.getModels().some(m=>m.uri.path==='/x.py')"))
    g.click('#views >> text=Cerca');g.fill('#side input','somma');g.locator('#side button >> text=main.js:1').click();g.wait_for_selector('#mon .selected-text',state='attached');ok('salto dalla ricerca',1)
    g.click('#views >> text=Stile');m=g.get_by_label('Minimappa',exact=True);on_=lambda:g.wait_for_function("(document.querySelector('#mon .minimap')?.offsetWidth||0)>0");on_();ok('minimappa accesa di serie',m.is_checked());m.uncheck();g.wait_for_function("!(document.querySelector('#mon .minimap')?.offsetWidth)");ok('minimappa spenta',1);g.get_by_label('Minimappa',exact=True).check();on_();ok('minimappa',1)
    g.screenshot(path='/tmp/monaco.png')
    c.set_offline(True);g.reload();g.wait_for_selector('#ed.mon .monaco-editor',timeout=20000);ok('offline',1)
    E=[x for x in E if x not in('somme is not defined','Canceled')];ok('nessun altro errore in console',not E or print(E))
    b.close()
finally: srv.kill()
