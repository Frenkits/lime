# Plugin: permessi, approvazione delle modifiche, versioni, rollback, dati, configurazione e copie.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8797','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
def plugin(name,body,perms=(),**more):
    return '/* lime-plugin '+json.dumps({'name':name,'permissions':list(perms),'commands':['Vai'],**more})+' */\n'+"lime.command('Vai', async () => {\n"+body+"\n});\n"
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800},accept_downloads=True);g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8797/?fastplugin');g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    P=lambda i='p-prova':S()['plugins'][i]
    out=lambda:g.inner_text('#out')
    last=lambda:out().strip().split('\n')[-1]
    def console():
        g.click('button:text-is("Console")')
    view=lambda:g.click('#views >> text=Plugin')
    dlg=lambda:g.inner_text('dialog')
    press=lambda t:g.click('dialog button:has-text("'+t+'")')
    def send(code):
        view();g.set_input_files('#side input[type=file]',files=[{'name':'x.js','mimeType':'text/javascript','buffer':code.encode()}]);g.wait_for_selector('dialog[open]')
    def add(code,button='Installa plugin'):
        send(code);press(button)
    def start(name='Prova'):
        view();g.evaluate("document.querySelector('#out').replaceChildren()")
        g.locator('#side .card',has_text=name).first.locator('button',has_text='▶ Vai').click()
    idle=lambda:g.wait_for_function("!document.querySelector('iframe.plugin-box')",timeout=15000)
    def details(name='Prova'):
        view();g.locator('#side .card',has_text=name).first.locator('text=Dettagli').click();g.wait_for_selector('#pcenter:not([hidden])')
    rule=lambda label,v:g.select_option('#pcenter select[aria-label^="Permesso: '+label+'"]',v)
    leave=lambda:g.click('#pcenter .pc-bar button:has-text("Chiudi")')
    page=lambda:g.inner_text('#pcenter .pc-main')
    READ='leggere i file del progetto';WRITE='proporre nuovi file e modifiche'
    files=S()['files'];main=files['main.js']

    # permessi: consenti, chiedi, nega
    v1=plugin('Prova',"await lime.ui.log('letto '+(await lime.files.read('main.js')).length);const n=await lime.storage.get('n')||0;await lime.storage.set('n',n+1)",['files:read'],author='Ric',reasons={'files:read':'per contare'})
    send(v1);ok('versione, autore e motivo prima di installare','1.0.0' in dlg() and 'Ric' in dlg() and 'per contare' in dlg());press('Installa plugin')
    start();idle();ok('consentito',('letto '+str(len(main))) in last())
    details();rule(READ,'deny');leave();start();idle();ok('negato (revocato)','permesso negato' in last())
    details();rule(READ,'ask');leave();start();g.wait_for_selector('dialog[open] >> text=vuole leggere');press('Nega');idle();ok('chiesto e negato','permesso negato' in last())
    start();g.wait_for_selector('dialog[open]');g.wait_for_timeout(2500);press('Consenti per questo comando');idle();ok('chiesto e consentito (l’attesa non conta)','letto' in last())
    start();g.wait_for_selector('dialog[open]');g.keyboard.press('Escape');idle();ok('Esc vale come no','permesso negato' in last())
    details();ok('registro attività','negato' in page() and 'eseguito' in page());rule(READ,'allow');leave()
    add(plugin('Doppio',"await Promise.all([lime.files.list(),lime.files.read('main.js')]);await lime.ui.log('due insieme')",['files:read']))
    details('Doppio');rule(READ,'ask');leave();start('Doppio');g.wait_for_selector('dialog[open]');press('Consenti per questo comando');idle();ok('due richieste insieme, una sola domanda','due insieme' in out())

    # modifiche: solo proposte
    add(plugin('Scrive',"await lime.files.write('main.js','CAMBIATO');await lime.files.write('nuovo.js','1');await lime.ui.log('vedo '+await lime.files.read('main.js'))",['files:read','files:write']))
    start('Scrive');idle();s=S();console()
    ok('il plugin vede la sua bozza, i file no','vedo CAMBIATO' in out() and s['files']['main.js']==main and 'nuovo.js' not in s['files'])
    g.click('button:text-is("Attività AI")');g.click('#out button:has-text("Scarta")');ok('scartate',S()['files']['main.js']==main and 'nuovo.js' not in S()['files'])
    start('Scrive');idle();start('Scrive');idle();ok('non copre una proposta in attesa','in attesa' in last())
    g.reload();g.wait_for_selector('#ed.mon .monaco-editor');ok('la proposta resta dopo la ricarica','CAMBIATO' in S()['proposal']['files'][0]['content'])
    g.click('button:text-is("Attività AI")');g.click('#out button:has-text("Applica modifiche")')
    ok('applicate con il tuo sì, e snapshot',S()['files']['main.js']=='CAMBIATO' and S()['files']['nuovo.js']=='1' and S()['snaps'][0]['label']=='Prima del plugin Scrive')
    add(plugin('Rompe',"await lime.files.write('main.js','META');throw new Error('boom')",['files:write']))
    start('Rompe');idle();ok('se fallisce a metà non propone niente','scartate' in out() and not S().get('proposal'))

    # aggiornamento, identità, rollback
    view();g.locator('#side .card',has_text='Prova').locator('text=Attivo').click()
    n=P()['data']['n']
    v2=plugin('Prova',"await lime.ui.log('due')",['files:read','files:write'],author='Ric',version='2.0.0',changelog='ora scrive')
    send(v2);t=dlg();ok('confronto, novità e permesso nuovo','1.0.0 → 2.0.0' in t and 'ora scrive' in t and 'NUOVO' in t and 'Cosa cambia nel codice' in t);press('Annulla')
    ok('annullato: resta la 1',P()['version']=='1.0.0')
    add(v2,'Aggiorna plugin');x=P();ok('aggiornato senza riattivarsi, dati tenuti',x['version']=='2.0.0' and x['enabled'] is False and x['data']['n']==n)
    fake=plugin('Prova',"await lime.ui.log(JSON.stringify(await lime.storage.get('n')))",author='Altro')
    send(fake);ok('omonimo: niente aggiornamento','altro autore' in dlg() and g.locator('dialog button:has-text("Aggiorna")').count()==0);press('Installa plugin')
    ok('omonimo a parte, senza dati',P('p-prova~2')['data']=={} and P()['version']=='2.0.0')
    details();g.click('#pcenter button:has-text("Torna alla 1.0.0")');press('Conferma');ok('rollback con i dati',P()['version']=='1.0.0' and P()['data']['n']==n and P()['history'][0]['version']=='2.0.0');leave()
    send(plugin('Futuro','',apiVersion=2)) if False else None
    view();g.set_input_files('#side input[type=file]',files=[{'name':'z.js','mimeType':'text/javascript','buffer':plugin('Futuro','',apiVersion=2).encode()}]);g.wait_for_selector('#out >> text=versione 2 delle funzioni');ok('versione dell’API controllata','p-futuro' not in S()['plugins'])

    # configurazione
    details()
    with g.expect_download() as d: g.click('#pcenter button:has-text("Salva configurazione")')
    cfg=json.load(open(d.value.path()));ok('configurazione salvata',cfg['data']['n']==n and cfg['rules']=={'files:read':'allow'})
    cfg['data']={'n':99};cfg['rules']={'files:read':'deny','files:write':'allow'}
    g.set_input_files('#pcenter input[aria-label="Ripristina configurazione"]',files=[{'name':'c.json','mimeType':'application/json','buffer':json.dumps(cfg).encode()}]);press('Conferma')
    ok('ripristinata, senza permessi in più',P()['data']=={'n':99} and P()['rules']=={'files:read':'deny'});leave()
    details('Doppio');g.set_input_files('#pcenter input[aria-label="Ripristina configurazione"]',files=[{'name':'c.json','mimeType':'application/json','buffer':json.dumps(cfg).encode()}]);press('Conferma');ok('di un altro plugin: rifiutata',P('p-doppio')['data']=={});leave()

    # copia di tutto
    g.click('text=App');
    with g.expect_download() as d: press('Salva una copia di tutto')
    copy=json.load(open(d.value.path()));saved=[x for x in copy['plugins'] if '"Prova"' in x['code'] and x['data']]
    ok('nella copia regole e versioni',saved[0]['rules']=={'files:read':'deny'} and saved[0]['history'])

    # rimozione
    def drop(erase=False):
        view();g.locator('#side .card',has_text='1.0.0 · Ric').locator('text=×').click()
        if erase: g.check('dialog input[type=checkbox]')
        press('Conferma')
    drop();ok('rimosso, dati da parte','p-prova' not in S()['plugins'] and S()['pluginTrash']['p-prova']['data']=={'n':99})
    send(v1);g.check('dialog input[type=checkbox]');press('Installa plugin');ok('dati e permessi recuperati',P()['data']=={'n':99} and P()['rules']=={'files:read':'deny'})
    drop(True);ok('eliminati se lo chiedi','p-prova' not in S()['pluginTrash'])

    # plugin di prima di questa versione
    g.evaluate("""c=>{const s=JSON.parse(localStorage.lime);s.plugins={'p-vecchio':{id:'p-vecchio',name:'Vecchio',description:'',commands:['Vai'],permissions:['files:read'],code:c,enabled:true,data:{k:1}}};localStorage.lime=JSON.stringify(s)}""",plugin('Vecchio',"await lime.ui.log('ancora vivo '+(await lime.files.list()).length)",['files:read']))
    g.reload();g.wait_for_selector('#ed.mon .monaco-editor');start('Vecchio');idle();ok('i plugin di prima funzionano ancora, con i dati','ancora vivo' in out() and P('p-vecchio')['data']=={'k':1})
    ok('nessun errore',not [x for x in E if x!='Canceled'] or print(E))
    b.close()
finally: srv.kill()
