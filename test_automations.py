import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8772','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    c.route('https://fonts.*/**',lambda r:r.abort())
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    ready=lambda:g.wait_for_selector('#ed.mon .monaco-editor')
    view=lambda:g.click('#views button:has-text("Automazioni")')
    g.goto('http://localhost:8772/');ready()
    def load(files,autos,active='main.js'):
        g.evaluate("([f,a,x])=>{const s=JSON.parse(localStorage.lime);s.files=f;s.autos=a;s.active=x;s.open=[x];s.runs=[];localStorage.lime=JSON.stringify(s)}",[files,autos,active]);g.reload();ready()
    card=lambda name:g.locator('#side .card').filter(has=g.locator(f'b:text-is("{name}")'))
    def start(name):
        n=len(S()['runs']);view();card(name).locator('button:has-text("Avvia")').click()
        g.wait_for_function("n=>JSON.parse(localStorage.lime).runs.length>n",arg=n,timeout=15000);return S()['runs'][0]
    def template(name):
        view();g.click('#side button:has-text("Nuova automazione")');g.click(f'dialog button:has-text("{name}")')
    save=lambda:g.click('dialog button:has-text("Salva automazione")')
    files={'main.js':'const a=1;\n','rotto.js':'function (\n','note.md':'ciao'}
    # le automazioni di prima (solo stringhe) funzionano ancora
    load(files,[{'name':'Vecchia','trigger':'manual','ext':'','on':True,'steps':['check','snap']}])
    r=start('Vecchia');ok('automazione vecchia',r['status']=='completata' and any('sintassi corretta' in l for l in r['lines']))
    template('Controlla tutti i file JavaScript');save();r=start('Controllo completo');print(r['lines'])
    ok('ciclo, condizione e variabile',any('1 file con errori' in l for l in r['lines']) and r['status']=='con errori')
    # costruzione a mano: se / altrimenti e ripeti
    template('Vuota');g.fill('dialog input[aria-label=Nome]','A mano')
    top='dialog select[aria-label="Aggiungi in passi"]'
    g.select_option(top,'repeat');g.fill('dialog input[aria-label=Volte]','3')
    g.select_option('dialog select[aria-label="Aggiungi in ripetizione"]','set');g.fill('dialog input[aria-label="Nome della variabile"]','n');g.select_option('dialog select[aria-label=Operazione]','+');g.fill('dialog input[aria-label=Valore]','1')
    g.select_option(top,'if');g.select_option('dialog select[aria-label=Condizione]','greater');g.locator('dialog input[aria-label="Nome della variabile"]').nth(1).fill('n');g.locator('dialog input[aria-label=Valore]').nth(1).fill('2')
    g.select_option('dialog select[aria-label="Aggiungi in allora"]','log');g.locator('dialog input[aria-label=Testo]').fill('tre giri: {{n}} su {{file}}')
    g.select_option('dialog select[aria-label="Aggiungi in altrimenti"]','stop')
    g.screenshot(path='/tmp/builder.png');save()
    r=start('A mano');ok('ripeti e se',any('tre giri: 3 su main.js' in l for l in r['lines']))
    # flusso riutilizzabile, rinominato
    template('Vuota');g.fill('dialog input[aria-label=Nome]','Chiama');g.select_option(top,'call');g.select_option('dialog select[aria-label="Automazione da usare"]','A mano');save()
    r=start('Chiama');ok('richiama',any('tre giri' in l for l in r['lines']))
    view();card('A mano').locator('button:has-text("Modifica")').click();g.fill('dialog input[aria-label=Nome]','Base');save()
    ok('rinomina aggiorna i richiami',any('tre giri' in l for l in start('Chiama')['lines']))
    template('Vuota');g.fill('dialog input[aria-label=Nome]','Base');save();ok('nomi doppi rifiutati',g.locator('dialog >> text=Esiste già').count());g.click('dialog button:has-text("Annulla")')
    # ricorsione e limiti
    load(files,[{'name':'Giro','trigger':'manual','ext':'','on':True,'steps':[{'t':'call','flow':'Giro'}]},
      {'name':'Tanti','trigger':'manual','ext':'','on':True,'steps':[{'t':'repeat','times':20,'until':'','do':[{'t':'repeat','times':20,'until':'','do':[{'t':'set','name':'x','op':'+','value':'1'},{'t':'set','name':'y','op':'=','value':'1'}]}]}]}])
    r=start('Giro');ok('ricorsione fermata',r['status']=='interrotta')
    r=start('Tanti');ok('limite dei passi',r['status']=='interrotta' and any('troppi passi' in l for l in r['lines']))
    # commit solo senza errori, al salvataggio
    load(files,[])
    g.click('#views button:has-text("Git")');g.click('#side button:has-text("Inizializza Git")');g.fill('dialog input[aria-label=Nome]','Prova');g.click('dialog button:has-text("Continua")');g.wait_for_selector('#side >> text=Primo commit')
    template('Commit se non ci sono errori');save()
    g.evaluate("window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/main.js').setValue('const a=2;\\n')");g.click('#bsave')
    g.click('#views button:has-text("Git")');g.wait_for_selector('#side >> text=Salvato main.js');ok('commit automatico',1)
    g.evaluate("window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/main.js').setValue('const =;\\n')");g.click('#bsave');g.wait_for_timeout(1200)
    ok('niente commit con errori',any('Niente commit' in l for l in S()['runs'][0]['lines']))
    # plugin dentro un'automazione
    view();g.click('#views button:has-text("Plugin")');g.click('#side button:has-text("Esempi")');g.click('dialog button:has-text("Conta righe")');g.click('dialog button:has-text("Installa plugin")')
    template('Vuota');g.fill('dialog input[aria-label=Nome]','Con plugin');g.select_option(top,'plugin');g.select_option('dialog select[aria-label="Comando del plugin"]',label='Conta righe (Conta righe)');save()
    r=start('Con plugin');ok('passo plugin',r['status']=='completata' and g.locator('#out >> text=parole').count())
    view();g.click('#side button:has-text("Registro")');ok('registro',g.locator('dialog summary').count()>=3);g.click('dialog button:has-text("Chiudi")')
    g.keyboard.press('Control+k');g.keyboard.type('avvia con plugin');n=len(S()['runs']);g.keyboard.press('Enter');g.wait_for_function("n=>JSON.parse(localStorage.lime).runs.length>n",arg=n);ok('dalla palette',1)
    # importazione: passi sconosciuti scartati, automazioni in pausa
    g.click('#bapp');g.set_input_files('input[type=file]',files=[{'name':'i.json','mimeType':'application/json','buffer':json.dumps({'lime':1,'name':'Importato','files':{'a.js':'1'},'autos':[{'name':'X','trigger':'boh','ext':5,'on':True,'steps':['check','formatta',{'t':'hack'},{'t':'repeat','times':999,'do':[{'t':'log','text':'ok'}]}]}]}).encode()}]);g.wait_for_timeout(500)
    a=S()['autos'][0];ok('import ripulito',not a['on'] and a['trigger']=='manual' and a['steps']==['check',{'t':'repeat','times':20,'until':'','do':[{'t':'log','text':'ok'}]}])
    ok('registro separato per progetto',S()['runs']==[])
    view();g.screenshot(path='/tmp/autos.png')
    E=[x for x in E if x!='Canceled'];ok('nessun errore',not E or print(E))
    b.close()
finally: srv.kill()
