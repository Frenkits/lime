# I permessi nuovi dei plugin: terminale (solo proposta), appunti, informazioni e Git in lettura.
# Il terminale vero si prova nell'app (test_local.py).
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8791','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
def plugin(name,body,perms=(),**more):
    return '/* lime-plugin '+json.dumps({'name':name,'permissions':list(perms),'commands':['Vai'],**more})+' */\n'+"lime.command('Vai', async () => {\n"+body+"\n});\n"
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800},permissions=['clipboard-read','clipboard-write']);g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8791/');g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    out=lambda:g.inner_text('#out')
    view=lambda:g.click('#views >> text=Plugin')
    dlg=lambda:g.inner_text('dialog')
    press=lambda t:g.click('dialog button:has-text("'+t+'")')
    def send(code):
        view();g.set_input_files('#side input[type=file]',files=[{'name':'x.js','mimeType':'text/javascript','buffer':code.encode()}])
    idle=lambda:g.wait_for_function("!document.querySelector('iframe.plugin-box')",timeout=15000)
    def start(name):
        view();g.evaluate("document.querySelector('#out').replaceChildren()")
        g.locator('#side .card',has_text=name).first.locator('button',has_text='▶ Vai').click();g.wait_for_timeout(200);idle();g.click('button:text-is("Console")')
    def add(code,rules={}):
        send(code);g.wait_for_selector('dialog[open]')
        for label,v in rules.items():g.select_option('dialog select[aria-label^="Permesso: '+label+'"]',v)
        press('Installa plugin')
    TERM='proporre comandi';CLIP='copiare testo'

    # terminale: mai insieme all'AI, mai consentito per sempre, negato in partenza
    send(plugin('Misto','',['ai','terminal']));g.wait_for_selector('#out >> text=non può chiedere insieme il terminale e l’AI');ok('terminale e AI insieme: rifiutato',g.locator('dialog[open]').count()==0)
    T="try{await lime.ui.log('esito '+await lime.terminal.propose('node --version'))}catch(e){await lime.ui.log(e.message)}"
    send(plugin('Term',T,['terminal']));g.wait_for_selector('dialog[open]');sel=g.locator('dialog select')
    ok('negato in partenza, senza “Consenti”',sel.input_value()=='deny' and sel.locator('option').all_inner_texts()==['Chiedi ogni volta','Nega'])
    ok('l’avviso sui rischi','può cancellare file o usare internet' in dlg());press('Installa plugin')
    start('Term');ok('negato: non parte','permesso negato' in out())
    g.evaluate("()=>{const s=JSON.parse(localStorage.lime);s.plugins['p-term'].rules.terminal='allow';s.pluginSettings.defaults={terminal:'allow'};localStorage.lime=JSON.stringify(s)}");g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    start('Term');ok('un “consenti” scritto a mano non vale','permesso negato' in out())
    send(plugin('Term2',T,['terminal']));g.wait_for_selector('dialog[open]');ok('nemmeno come scelta di partenza',g.locator('dialog select').input_value()=='deny');press('Annulla')
    view();g.locator('#side .card',has_text='Term').locator('text=Dettagli').click();g.select_option('#pcenter select[aria-label^="Permesso: '+TERM+'"]','ask');g.click('#pcenter .pc-bar button:has-text("Chiudi")')
    start('Term');ok('sul web il terminale non c’è, e lo dice','solo nell’app desktop' in out())
    for bad in ["'a\\nb'","'a\\u202eb'","'x'.repeat(301)","''"]:
        add(plugin('Cattivo'+str(len(bad)),"await lime.terminal.propose("+bad+")",['terminal']),{TERM:'ask'});start('Cattivo'+str(len(bad)));ok('comando rifiutato: '+bad,'comando non valido' in out())

    # appunti
    add(plugin('Copia',"await lime.clipboard.write('ciao dagli appunti')",['clipboard']),{CLIP:'allow'});start('Copia')
    ok('copia negli appunti, e lo dice',g.evaluate("navigator.clipboard.readText()")=='ciao dagli appunti' and g.locator('text=ha copiato negli appunti').count())
    add(plugin('Legge',"await lime.ui.log(typeof lime.clipboard.read+' '+typeof lime.terminal.run)"));start('Legge');ok('niente lettura appunti né esecuzione diretta','undefined undefined' in out())
    add(plugin('Senza',"await lime.clipboard.write('x')"));start('Senza');ok('senza permesso: no','permesso mancante: clipboard' in out())

    # informazioni e Git
    INFO="const i=await lime.env.info();await lime.ui.log('info '+i.project+' '+i.os+' '+i.lime+' '+i.app);await lime.ui.log('stato '+JSON.stringify(await lime.git.status()));const l=await lime.git.log();await lime.ui.log('log '+(l&&l.map(x=>x.message+'/'+x.author)))"
    add(plugin('Info',INFO,['info','git:read']));start('Info');ok('informazioni','info '+S()['project']['name']+' Linux '+json.load(open('package.json'))['version']+' false' in out());ok('senza Git: null','stato null' in out() and 'log null' in out())
    g.click('#views >> text=Git');g.click('#side button:has-text("Inizializza Git")');g.fill('dialog input[aria-label=Nome]','Prova');press('Continua');g.wait_for_selector('#side >> text=Primo commit')
    g.evaluate("limeMonaco.editor.getModels().find(m=>m.uri.path==='/main.js').setValue('cambiato')");g.wait_for_timeout(700)
    before=S();start('Info');ok('stato e cronologia',('"branch":"main"' in out()) and '"name":"main.js","state":"modificato"' in out() and 'log Primo commit/Prova' in out());ok('Git non cambia niente',S()['files']==before['files'] and S()['git']==before['git'])

    # da un'automazione
    g.evaluate("()=>{const s=JSON.parse(localStorage.lime);s.autos=[{name:'Auto',trigger:'manual',on:true,steps:[{t:'plugin',id:'p-term',command:'Vai'},{t:'plugin',id:'p-copia',command:'Vai'}]}];localStorage.lime=JSON.stringify(s)}");g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    g.evaluate("navigator.clipboard.writeText('mio')");g.keyboard.press('Control+k');g.keyboard.type('avvia auto');g.keyboard.press('Enter');g.wait_for_function("(JSON.parse(localStorage.lime).runs||[]).length");g.wait_for_timeout(500);g.click('button:text-is("Console")')
    ok('da un’automazione: niente comandi né appunti','automazione non può proporre comandi' in out() and g.evaluate("navigator.clipboard.readText()")=='mio')

    # Developer Studio: nella prova si vede soltanto
    def studio():
        view();g.click('#side button:has-text("Apri Plugin Center")');g.click('#pcenter .pc-nav button:text-is("Developer Studio")')
    studio();g.select_option('#pcenter select[aria-label=Modello]','Propone un comando');g.fill('#pcenter input[aria-label="Nome del nuovo plugin"]','Versione');g.click('#pcenter button:text-is("Crea")')
    g.click('#pcenter button:text-is("Prova “Avvia”")');g.wait_for_selector('#pcenter >> text=riuscito');t=g.text_content('#pcenter .pc-main');ok('prova: comando mostrato, non eseguito','comando proposto (nella prova non viene eseguito): node --version' in t)
    g.click('#pcenter .pc-nav button:text-is("Permessi")');ok('tabella dei permessi',all(x in g.text_content('#pcenter .pc-main') for x in [TERM,CLIP,'Git']))
    g.click('#pcenter .pc-nav button:text-is("Esplora")')
    for name in ['Riassunto del progetto','Controlla Node e npm']:
        g.locator('#pcenter .pc-card',has=g.locator('b:text-is("'+name+'")')).locator('button:text-is("Installa")').click();ok(name+': installabile senza sospetti',g.locator('dialog button:has-text("Installa plugin")').is_enabled());press('Annulla')
    ok('nessun errore',not [x for x in E if x!='Canceled'] or print(E))
    b.close()
finally: srv.kill()
