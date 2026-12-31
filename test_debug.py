# Debugger Python: breakpoint, passi, variabili, call stack, watch ed errori, nel browser vero.
import subprocess,time,threading,http.server
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8822','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
HITS=[]
class Spy(http.server.BaseHTTPRequestHandler):
    def do_GET(s):HITS.append(s.path);s.send_response(200);s.send_header('Access-Control-Allow-Origin','*');s.end_headers()
    def log_message(s,*a):pass
spy=http.server.ThreadingHTTPServer(('127.0.0.1',8823),Spy);threading.Thread(target=spy.serve_forever,daemon=True).start()
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
MAIN='''from util.calc import doppio

class Cassa:
    def __init__(self):
        self.voci = [1, 2]

def somma(cassa):
    totale = 0
    for v in cassa.voci:
        totale += doppio(v)
    return totale

c = Cassa()
r = somma(c)
print("totale", r)
'''
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[];c=b.new_context(viewport={'width':1366,'height':860});c.route('https://fonts.*/**',lambda r:r.abort())
    g=c.new_page()
    # "Canceled" è l’annullamento interno di Monaco quando si cambia file mentre sta ancora lavorando.
    g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) or (str(e)=='Canceled' and 'monaco/main.js' in (e.stack or '')) else E.append(str(e)))
    g.goto('http://localhost:8822/');g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(1000)
    state=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    def term(cmd):
        g.click('#btabs button:has-text("Terminale")');g.fill('#cli',cmd);g.press('#cli','Enter')
    def setv(name,text):g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text]);g.wait_for_timeout(300)
    def make(name,text):term('touch '+name);g.wait_for_timeout(200);setv(name,text)
    def open_(name):g.evaluate("n=>[...document.querySelectorAll('#tabs button')].find(b=>b.textContent===n).click()",name);g.wait_for_timeout(300)
    def line(n):g.evaluate("n=>{const e=window.limeMonaco.editor.getEditors()[0];e.setPosition({lineNumber:n,column:1});e.focus()}",n)
    panel=lambda:g.locator('#out').inner_text()
    def tab(name):g.click(f'#btabs button:text-is("{name}")');return panel()
    def paused(where,t=60000):
        g.wait_for_function("w=>{const o=document.querySelector('#out');return o.querySelector('.dbg-grid .on')?.textContent.endsWith(w)}",arg=where,timeout=t);return panel()
    idle=lambda:g.wait_for_selector('#out .dbg-bar button:text-is("Avvia debug")',timeout=60000)
    press=lambda label:g.click(f'#out .dbg-bar button:text-is("{label}")')
    here=lambda:g.evaluate("window.limeMonaco.editor.getModels().flatMap(m=>m.getAllDecorations().filter(d=>d.options.className==='dbg-line').map(d=>m.uri.path+':'+d.range.startLineNumber))")

    ok('il pulsante Debug c’è solo per i file Python',not g.locator('#bdebug').is_visible())
    make('util/__init__.py','');make('util/calc.py','def doppio(x):\n    y = x * 2\n    return y\n');make('main.py',MAIN)
    open_('main.py');ok('e compare aprendo un .py',g.locator('#bdebug').is_visible())
    # breakpoint col clic nel margine e con F9
    box=g.locator('#mon .view-line').first.bounding_box()
    g.mouse.click(g.locator('#mon .margin').first.bounding_box()['x']+10,g.locator('#mon .view-lines .view-line:has-text("r = somma")').bounding_box()['y']+8);g.wait_for_timeout(300)
    ok('clic a sinistra del numero: breakpoint',state()['debug']['bp']=={'main.py':[14]} and g.locator('#mon .dbg-bp').count()==1)
    line(10);g.keyboard.press('F9');g.wait_for_timeout(200);ok('F9 ne mette un altro',state()['debug']['bp']['main.py']==[10,14])
    g.keyboard.press('F9');g.wait_for_timeout(200);ok('e lo toglie',state()['debug']['bp']['main.py']==[14])
    g.click('#bdebug');t=paused('main.py:14')
    ok('si ferma sul breakpoint','Breakpoint' in t and here()==['/main.py:14'] and 'totale' not in tab('Console'));tab('Debug')
    press('Step Into');paused('main.py:8');ok('Step Into entra nella funzione',g.locator('#out .dbg-grid .on').inner_text().startswith('somma') and 'cassa = ' in panel())
    press('Step Over');paused('main.py:9');press('Step Over');paused('main.py:10');ok('Step Over avanza di una riga','totale = 0' in panel())
    g.fill('#out input[aria-label="Nuova espressione da controllare"]','totale + 100');g.press('#out input[aria-label="Nuova espressione da controllare"]','Enter')
    g.wait_for_function("document.querySelector('#out').innerText.includes('totale + 100 = 100')");ok('watch',True)
    g.fill('#out input[aria-label="Nuova espressione da controllare"]','boh');g.click('#out button:text-is("Aggiungi")')
    g.wait_for_function("document.querySelector('#out').innerText.includes('NameError')");ok('un watch sbagliato mostra l’errore e non ferma niente',True)
    press('Step Over');paused('main.py:9');ok('Step Over salta dentro doppio()','totale + 100 = 102' in panel())
    press('Step Over');paused('main.py:10');press('Step Into');paused('util/calc.py:2')
    ok('Step Into passa a un altro file',state()['active']=='util/calc.py' and here()==['/util/calc.py:2'] and 'x = 2' in panel())
    stack=g.locator('#out .dbg-grid .dbg-col').first.locator('button').all_inner_texts()
    ok('call stack completo',[s.split(' — ')[0] for s in stack]==['doppio','somma','programma'])
    g.locator('#out .dbg-grid .dbg-col button',has_text='somma').click();paused('main.py:10')
    ok('cliccando nello stack si vedono le variabili di quella funzione','totale = 2' in panel() and state()['active']=='main.py')
    g.locator('#out summary',has_text='cassa = ').click();g.locator('#out summary',has_text='voci = ').first.click()
    ok('un oggetto si apre nei suoi pezzi','1 = 2  (int)' in panel())
    press('Step Out');paused('main.py:9');ok('Step Out torna al chiamante',g.locator('#out .dbg-grid .on').inner_text().startswith('somma'))
    ok('quello che avevi aperto resta aperto','1 = 2  (int)' in panel())
    press('Step Out');paused('main.py:15');press('Step Over');idle();ok('dopo l’ultima riga il programma finisce',here()==[]);ok('il programma ha finito giusto','totale 6' in tab('Console'))

    # breakpoint in un ciclo e in un altro file, F5
    open_('util/calc.py');line(3);g.keyboard.press('F9');open_('main.py');g.click('#bdebug');paused('main.py:14')
    g.keyboard.press('F5');paused('util/calc.py:3');ok('F5 continua fino al breakpoint in un altro file','y = 2' in panel())
    g.keyboard.press('F5');g.wait_for_function("document.querySelector('#out').innerText.includes('y = 4')");ok('e al giro dopo del ciclo',True)
    g.click('#bstop');idle();ok('Ferma chiude il debug',here()==[] and 'totale 6\ntotale 6' not in tab('Console'))
    # il breakpoint segue la riga
    open_('util/calc.py');setv_line=g.evaluate("(()=>{const m=window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/util/calc.py');m.applyEdits([{range:new window.limeMonaco.Range(1,1,1,1),text:'# nota\\n'}]);return 1})()");g.wait_for_timeout(300)
    ok('scrivendo sopra, il breakpoint si sposta',state()['debug']['bp']['util/calc.py']==[4])
    tab('Debug');g.click('#out button[aria-label="Togli il breakpoint util/calc.py:4"]');g.click('#out button[aria-label="Togli il breakpoint main.py:14"]')
    ok('dall’elenco si tolgono',state()['debug']['bp']=={})
    g.reload();g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(800);ok('i watch restano dopo il ricaricamento',state()['debug']['watch']==['totale + 100','boh'])

    # senza breakpoint: prima riga
    high=lambda:g.evaluate("document.querySelector('#bot').offsetHeight");low=high()
    open_('main.py');g.click('#bdebug');paused('main.py:1');ok('senza breakpoint si ferma alla prima riga',True);ok('in pausa il pannello si alza',high()>low+80)
    g.keyboard.press('Shift+F5');idle();ok('e finito il debug torna com’era',high()==low)

    # errori
    make('err.py','def f(n):\n    d = {"a": n}\n    return 1 / n\n\ntry:\n    int("x")\nexcept ValueError:\n    pass\nf(0)\n');line(1);g.keyboard.press('F9');g.keyboard.press('F9')
    open_('err.py');g.click('#bdebug');paused('err.py:1');press('Continua')
    paused('err.py:3');ok('errore non gestito: si ferma lì, con le variabili','ZeroDivisionError' in panel() and "d = {'a': 0}" in panel() and g.locator('#out .dbg-bar button:text-is("Termina")').count()==1)
    press('Termina');idle();ok('e l’errore resta in Problemi','err.py:3 ZeroDivisionError' in tab('Problemi'));tab('Debug')
    g.check('#out label:has-text("anche sugli errori gestiti") input');g.click('#bdebug');paused('err.py:1');press('Continua');paused('err.py:6')
    ok('con l’opzione si ferma anche su quelli gestiti','ValueError' in panel());press('Continua');paused('err.py:3');press('Continua')
    g.wait_for_function("document.querySelector('#out').innerText.includes('Errore non gestito')");press('Termina');idle()
    g.uncheck('#out label:has-text("anche sugli errori gestiti") input')

    # input, asyncio, lambda
    make('vari.py','import asyncio\nnome = input("Nome? ")\nasync def m():\n    x = 1\n    await asyncio.sleep(0.05)\n    x += 1\n    print(nome, x, sorted([2,1], key=lambda v: -v))\nasyncio.run(m())\n')
    open_('vari.py');line(6);g.keyboard.press('F9');g.click('#bdebug');g.locator('dialog[open] input').wait_for(timeout=60000);g.fill('dialog input','Ada');g.press('dialog input','Enter')
    paused('vari.py:6');ok('input() e asyncio funzionano in debug','x = 1' in panel());press('Step Over');paused('vari.py:7');press('Step Into');paused('vari.py:7')
    ok('Step Into entra in una lambda',g.locator('#out .dbg-grid .on').inner_text().startswith('<lambda>'));press('Ferma');idle()

    # isolamento: un watch non può uscire
    g.evaluate("localStorage.setItem('lime-github','ghp_SEGRETO')")
    make('w.py','import js, urllib.request\nx = 1\n');open_('w.py');line(2);g.keyboard.press('F9');g.click('#bdebug');paused('w.py:2')
    for expr in ['js.localStorage.getItem("lime-github")','urllib.request.urlopen("http://127.0.0.1:8823/w")','js.fetch("http://127.0.0.1:8823/f")','js.parent.document.title']:
        g.fill('#out input[aria-label="Nuova espressione da controllare"]',expr);g.press('#out input[aria-label="Nuova espressione da controllare"]','Enter');g.wait_for_timeout(700)
    g.wait_for_timeout(1000);ok('un watch non legge i dati di LIME e non va in internet','ghp_SEGRETO' not in panel() and HITS==[])
    g.screenshot(path='/tmp/debug.png');press('Continua');idle()

    # Esegui normale non si ferma; progetti separati
    g.click('#brun');g.wait_for_timeout(2500);ok('Esegui normale ignora i breakpoint',not g.locator('#bstop').is_visible())
    g.click('#bdebug');paused('w.py:2');g.screenshot(path='/tmp/debug2.png')
    g.select_option('#project','+new');g.fill('dialog input','Altro');g.select_option('dialog select','Script Python');g.click('dialog button:has-text("Crea progetto")');g.wait_for_timeout(800)
    tab('Debug');ok('cambiando progetto il debug si chiude e i breakpoint sono separati',g.locator('#out .dbg-bar button:text-is("Avvia debug")').count()==1 and not g.locator('#out button[aria-label^="Togli il breakpoint"]').count() and here()==[])

    # telefono: editor semplice
    m=b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True);m.route('https://fonts.*/**',lambda r:r.abort())
    h=m.new_page();h.on('pageerror',lambda e:E.append(str(e)));h.goto('http://localhost:8822/');h.wait_for_selector('#code');h.wait_for_timeout(800)
    h.click('#btabs button:text-is("Terminale")');h.fill('#cli','touch t.py');h.press('#cli','Enter');h.wait_for_timeout(300);h.fill('#code','a = 1\nb = 2\nprint(a + b)\n')
    ln=h.locator('#ln').bounding_box();lh=h.evaluate("parseFloat(getComputedStyle(document.querySelector('#ln')).lineHeight)")
    h.mouse.click(ln['x']+8,ln['y']+10+lh*1.5);h.wait_for_timeout(300);ok('sul telefono il breakpoint si mette toccando il numero','●2' in h.locator('#ln').inner_text())
    h.click('#bdebug');h.wait_for_function("document.querySelector('#ln').innerText.includes('▶2')",timeout=60000)
    ok('e si vede la riga in pausa, senza scorrimento laterale',h.evaluate('document.documentElement.scrollWidth<=innerWidth'));h.screenshot(path='/tmp/debug_m.png')
    ok('nessun errore',not E)
finally:srv.kill();spy.shutdown()
