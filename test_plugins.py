import subprocess,time,json,tempfile
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8771','-d','dist'],stdout=subprocess.DEVNULL,stderr=(log:=tempfile.TemporaryFile('w+')));time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
def plugin(name,body,perms=()):
    return '/* lime-plugin '+json.dumps({'name':name,'permissions':list(perms),'commands':['Vai '+name]})+' */\n'+"lime.command('Vai "+name+"', async () => {\n"+body+"\n});\n"
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800});g=c.new_page();E=[];outside=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    c.route('https://fonts.*/**',lambda r:r.abort())
    c.route('**/*steal*',lambda r:(outside.append(r.request.url),r.fulfill(body='x')))
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    out=lambda:g.inner_text('#out')
    g.goto('http://localhost:8771/?fastplugin');g.wait_for_selector('#ed.mon .monaco-editor')
    view=lambda:g.click('#views >> text=Plugin')
    def add(code):
        view();g.set_input_files('#side input[type=file]',files=[{'name':'x.js','mimeType':'text/javascript','buffer':code.encode()}])
        g.wait_for_selector('dialog[open] >> text=Analisi di sicurezza')
        sure=g.locator('dialog label:has-text("voglio installarlo") input')
        if sure.count(): sure.check()
        g.locator('dialog button',has_text='plugin').click()
    def run(name):
        g.evaluate("document.querySelector('#out').replaceChildren()")
        g.locator('#side button',has_text='▶ Vai '+name).click()
        g.wait_for_function("!document.querySelector('iframe.plugin-box')",timeout=15000)
    view();g.click('#side button:has-text("Esempi")');g.click('dialog button:has-text("Conta righe")')
    ok('permessi mostrati',g.locator('dialog >> text=leggere i file').count());g.click('dialog button:has-text("Installa plugin")')
    g.locator('#side button',has_text='▶ Conta righe').click();g.wait_for_selector('#out >> text=parole');ok('esempio eseguito',1)
    before=S()['files']['main.js']
    view();g.click('#side button:has-text("Esempi")');g.click('dialog button:has-text("Ordina righe")');g.click('dialog button:has-text("Installa plugin")')
    g.locator('#side button',has_text='▶ Ordina righe').click();g.wait_for_selector('#out >> text=Modifiche proposte dal plugin')
    ok('niente cambia senza il sì',S()['files']['main.js']==before and 'main.js' in g.inner_text('#out'));g.click('#out button:has-text("Applica modifiche")')
    g.wait_for_function("JSON.parse(localStorage.lime).snaps.every(s=>!s.files)")
    snap_files=lambda x:x.get('files') or g.evaluate("""id=>new Promise(ok=>{const r=indexedDB.open('lime-snapshots');r.onsuccess=()=>{const q=r.result.transaction('files').objectStore('files').get(id);q.onsuccess=()=>ok(q.result)}})""",x['snap'])
    s=S();ok('scrittura con snapshot',s['files']['main.js']!=before and s['snaps'][0]['label']=='Prima del plugin Ordina righe' and snap_files(s['snaps'][0])['main.js']==before)
    g.keyboard.press('Control+k');g.keyboard.type('conta righe');g.keyboard.press('Enter');g.wait_for_selector('#out >> text=parole');ok('dalla palette',1)
    add(plugin('Senza permessi',"const r=[];for(const f of[()=>lime.files.list(),()=>lime.files.read('main.js'),()=>lime.editor.active(),()=>lime.files.write('hack.js','1'),()=>lime.ai.ask('x')])try{await f();r.push('PASSATO')}catch(e){r.push('no')}\nawait lime.ui.log(r.join(','))"))
    run('Senza permessi');ok('permessi rispettati','no,no,no,no,no' in out() and 'hack.js' not in S()['files'])
    spy="""const r={};
r.pagina=typeof document+typeof window+typeof parent;
try{r.memoria=typeof localStorage}catch(e){r.memoria='negata'}
try{await fetch('http://localhost:8771/steal-fetch');r.fetch='PASSATO'}catch(e){r.fetch='no'}
try{await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('GET','http://localhost:8771/steal-xhr');x.onload=ok;x.onerror=no;x.send()});r.xhr='PASSATO'}catch(e){r.xhr='no'}
try{importScripts('http://localhost:8771/steal-script');r.script='PASSATO'}catch(e){r.script='no'}
try{new WebSocket('ws://localhost:8771/steal-ws')}catch(e){}
try{const w=new Worker('http://localhost:8771/steal-worker')}catch(e){}
try{await new Promise((ok,no)=>{const q=indexedDB.open('lime-git-p1');q.onsuccess=()=>q.result.objectStoreNames.length?no('VISTO'):ok();q.onerror=()=>ok()});r.db='no'}catch(e){r.db=String(e)}
postMessage({t:'call',id:999,op:'__proto__',a:[]});
postMessage({t:'call',id:998,op:'files.read',a:['main.js']});
await lime.ui.log(JSON.stringify(r))"""
    add(plugin('Spia',spy));run('Spia');r=json.loads(out()[out().index('{'):out().rindex('}')+1]);print(r)
    g.wait_for_timeout(500)
    ok('isolato dalla pagina',r['pagina']=='undefinedundefinedundefined' and r['memoria']!='object')
    ok('nessuna richiesta di rete',r['fetch']=='no' and r['xhr']=='no' and r['script']=='no' and not outside or print(outside))
    log.seek(0);seen=log.read();ok('il server non ha ricevuto nulla dal plugin','steal' not in seen and '/version.json' in seen)
    ok('database negato',r['db']=='no' or 'denied' in r['db'])
    add(plugin('Blocco','while(true){}'));run('Blocco');ok('ciclo infinito fermato','non rispondeva' in out())
    g.click('#brun');g.wait_for_timeout(1200);ok('LIME resta vivo',1)
    add(plugin('Rotto','questo non è javascript ('));run('Rotto');ok('errore di sintassi segnalato','Plugin Rotto:' in out())
    add(plugin('Domanda',"const n=await lime.ui.ask('Nome?');await lime.storage.set('n',n);await lime.ui.log('letto '+await lime.storage.get('n'))"))
    g.locator('#side button',has_text='▶ Vai Domanda').click();g.wait_for_selector('dialog[open] input');g.wait_for_timeout(2500);g.fill('dialog input','Ricca');g.press('dialog input','Enter')
    g.wait_for_selector('#out >> text=letto Ricca');ok('domanda e memoria del plugin (l’attesa non conta)',1)
    view();g.set_input_files('#side input[type=file]',files=[{'name':'y.js','mimeType':'text/javascript','buffer':b'console.log(1)'}]);g.wait_for_selector('#out >> text=intestazione')
    ok('senza intestazione rifiutato','manca l’intestazione' in out())
    g.click('#views >> text=Plugin');g.click('#side button:has-text("Nuovo plugin")');g.wait_for_selector('#side button:has-text("Installa il file attivo")')
    g.click('#side button:has-text("Installa il file attivo")');g.click('dialog button:has-text("Installa plugin")')
    g.locator('#side button',has_text='▶ Saluta').click();g.fill('dialog input','Ric');g.press('dialog input','Enter');g.wait_for_selector('#out >> text=Ciao Ric');ok('plugin creato in LIME',1)
    g.wait_for_timeout(2500);ok('nessun errore rosso su lime',g.locator('#mon .squiggly-error').count()==0)
    ok('pannello non tagliato',g.evaluate("(()=>{const a=document.querySelector('aside');return a.scrollWidth<=a.clientWidth})()"))
    g.screenshot(path='/tmp/plugins.png')
    g.locator('#side .card',has_text='Conta righe').locator('text=Attivo').click();ok('disattivato',g.locator('#side button',has_text='▶ Conta righe').count()==0)
    g.locator('#side .card',has_text='Spia').locator('text=×').click();g.click('dialog button:has-text("Conferma")');g.reload();g.wait_for_selector('#ed.mon .monaco-editor')
    s=S();ok('salvati dopo ricarica','p-spia' not in s['plugins'] and not s['plugins']['p-conta-righe']['enabled'])
    E=[x for x in E if x!='Canceled' and 'questo' not in x and 'SyntaxError' not in x and 'Unexpected' not in x and 'Illegal return' not in x];ok('nessun errore',not E or print(E))
    b.close()
finally: srv.kill()
