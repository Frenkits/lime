# Fase 1B: cartella di sicurezza. Il selettore di cartelle del sistema è simulato con una cartella privata del browser.
import subprocess,time,json,tempfile
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8818','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
FAKE="window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle(window.cartella||'Sicurezza',{create:true})"
LIST="""async(dir)=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle(dir||'Sicurezza',{create:true}),out={};for await(const[n,h]of d.entries())out[n]=await(await h.getFile()).text();return out}"""
PUT="""async([n,t])=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('Sicurezza',{create:true}),w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(t);await w.close()}"""
TODAY="new Date().toLocaleDateString('sv')"
try:
  with sync_playwright() as p:
    E=[]
    def context(init=FAKE):
        # Profilo salvato su disco, come nel browser di una persona.
        c=p.chromium.launch_persistent_context(tempfile.mkdtemp(),viewport={'width':1366,'height':768},accept_downloads=True);c.route('https://fonts.*/**',lambda r:r.abort())
        if init:c.add_init_script(init)
        return c
    def open_(c):
        g=c.new_page();g.on('crash',lambda *a:print('LA PAGINA SI E CHIUSA DI COLPO',flush=True));g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)));g.goto('http://localhost:8818/?fastcopy');ready(g);return g
    def ready(g):g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(900)
    def again(g):g.reload();ready(g)
    files=lambda g,d=None:g.evaluate(LIST,d)
    today=lambda g:'lime-sicurezza-'+g.evaluate(TODAY)+'.json'
    write=lambda g,t:g.evaluate("t=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/main.js').setValue(t)",t)
    main=lambda text:json.loads(text)['projects'][0]['files']['main.js']
    def app(g):
        if not g.locator('dialog[open] .safe').count():g.click('#bapp')
        return g.locator('dialog .safe')
    closed=lambda g:g.click('dialog button:has-text("Chiudi")')
    def choose(g):app(g).locator('text=Scegli cartella di sicurezza').click();g.wait_for_timeout(1500)

    c=context();g=open_(c);g.evaluate("localStorage.setItem('lime-github','ghp_'+'a'.repeat(36))")
    ok('prima di scegliere non salva nulla',app(g).locator('text=Scegli cartella').count()==1 and files(g)=={})
    choose(g);f=files(g);n=today(g);ok('scelta la cartella, salva subito la copia di oggi',list(f)==[n] and json.loads(f[n])['limeBackup']==1)
    ok('dice cartella e ultima copia','Sicurezza' in app(g).inner_text() and 'Ultima copia' in app(g).inner_text());closed(g)
    write(g,'const nuova = 1;\n');g.wait_for_timeout(2000);ok('dopo una modifica salva da solo',main(files(g)[n])=='const nuova = 1;\n' and len(files(g))==1)
    g.evaluate("()=>{let out=false;addEventListener('pagehide',()=>out=true);const q=FileSystemHandle.prototype.queryPermission;FileSystemHandle.prototype.queryPermission=function(o){if(out)localStorage.tardi=1;return q.call(this,o)}}")
    write(g,'const nuova = 2;\n');g.wait_for_timeout(200);again(g);ok('mentre la pagina si chiude non scrive nella cartella',not g.evaluate('localStorage.tardi'));g.wait_for_timeout(2000);ok('ricorda la cartella dopo la ricarica',main(files(g)[n])=='const nuova = 2;\n')
    ok('niente chiavi o token di LIME nella copia','ghp_' not in ''.join(files(g).values()))

    # Una copia più povera non cancella quella buona
    good='const tanto = "'+'x'*4000+'";\n';write(g,good);g.wait_for_timeout(2000);write(g,'');g.wait_for_timeout(2000);f=files(g)
    old=[x for x in f if x!=n];ok('prima di salvare molto meno, mette da parte la copia buona',len(old)==1 and main(f[old[0]])==good and main(f[n])=='')
    g.evaluate(PUT,[n,json.dumps({'limeBackup':1,'from':'un-altro-pc','projects':[{'name':'Di un altro PC','files':{'a':'1'}}]})]);write(g,'x\n');g.wait_for_timeout(2000)
    ok('la copia di un altro computer non viene persa',any('Di un altro PC' in t for x,t in files(g).items() if x!=n))

    # Ultime 10, senza toccare altri file
    for i in range(1,15):g.evaluate(PUT,[f'lime-sicurezza-2020-01-{i:02}.json','{"limeBackup":1,"projects":[]}'])
    g.evaluate(PUT,['foto.txt','mia']);g.evaluate(PUT,['lime-sicurezza-2019-01-01.json','un mio file con lo stesso nome'])
    write(g,'y\n');g.wait_for_timeout(2500);f=files(g);daily=sorted(x for x in f if len(x)==len(n) and x.startswith('lime-') and f[x].startswith('{"limeBackup"'))
    ok('restano le ultime 10 copie giornaliere',len(daily)==10 and n in daily and 'lime-sicurezza-2020-01-01.json' not in f)
    ok('gli altri file non si toccano',f['foto.txt']=='mia' and f['lime-sicurezza-2019-01-01.json']=='un mio file con lo stesso nome')

    # Ripristino dalla cartella
    write(g,'da ripristinare\n');g.wait_for_timeout(2000);write(g,'cambiato dopo\n')
    app(g).locator('text=Ripristina da qui').click();g.locator('dialog button',has_text=g.evaluate(TODAY)).last.wait_for()
    ok('elenca le copie con la data',g.locator('dialog button').count()>10)
    before=g.locator('#project option').count();g.locator('dialog button:text-is("'+g.evaluate(TODAY)+'")').click();g.wait_for_timeout(2500)
    ok('il ripristino aggiunge un progetto, senza sostituire',g.locator('#project option').count()==before+1)

    # Chiave scritta a mano nei file: chiede prima
    g.select_option('#project','p1');g.wait_for_timeout(800);secret='const k = "ghp_'+'b'*36+'";\n';write(g,secret);g.wait_for_timeout(2500)
    offer=g.locator('#toasts [data-keep]',has_text='chiave o un token');ok('chiave nei tuoi file: chiede e non salva',offer.is_visible() and 'ghp_bbbb' not in ''.join(files(g).values()))
    offer.locator('text=Salva comunque').click();g.wait_for_timeout(2000);ok('dopo il sì la salva','ghp_bbbb' in files(g)[n]);write(g,'pulito\n');g.wait_for_timeout(1500)

    # Cambiare cartella e disattivare
    g.evaluate("window.cartella='Nuova'");app(g).locator('text=Cambia cartella').click();g.wait_for_timeout(1500);ok('cambia cartella',today(g) in files(g,'Nuova') and 'Nuova' in app(g).inner_text())
    app(g).locator('text=Disattiva').click();g.wait_for_timeout(500);closed(g);snapshot=files(g,'Nuova');write(g,'dopo lo stop\n');g.wait_for_timeout(2000)
    ok('disattivata: non salva più e non cancella le copie',files(g,'Nuova')==snapshot);again(g);ok('e resta disattivata',app(g).locator('text=Scegli cartella').count()==1);closed(g);c.close()

    # Permesso mancante e salvataggio fallito: avvisa e LIME va avanti
    c=context();g=open_(c);choose(g);closed(g)
    c.add_init_script("if(!sessionStorage.ok){FileSystemHandle.prototype.queryPermission=async()=>'prompt';FileSystemHandle.prototype.requestPermission=async()=>{sessionStorage.ok=1;FileSystemHandle.prototype.queryPermission=async()=>'granted';return'granted'}}")
    again(g);ask=g.locator('#toasts [data-keep]',has_text='bisogno del permesso');ok('permesso mancante: avvisa',ask.is_visible())
    write(g,'senza permesso\n');g.wait_for_timeout(1500);ok('senza permesso non scrive, LIME salva normalmente',main(files(g)[today(g)])!='senza permesso\n' and g.evaluate("JSON.parse(localStorage.lime).files['main.js']")=='senza permesso\n')
    ask.locator('text=Consenti').click();g.wait_for_timeout(2000);ok('dopo il consenso salva',main(files(g)[today(g)])=='senza permesso\n')
    g.evaluate("()=>{FileSystemFileHandle.prototype.createWritable=async()=>{throw new Error('disco pieno')}}");good=files(g)[today(g)];write(g,'non ci sta\n');g.wait_for_timeout(2000)
    ok('scrittura fallita: avvisa',g.locator('#toasts [data-keep]',has_text='disco pieno').is_visible());ok('la copia di prima resta intatta',files(g)[today(g)]==good)
    ok('e LIME continua a funzionare',g.evaluate("JSON.parse(localStorage.lime).files['main.js']")=='non ci sta\n');c.close()

    # Browser senza questa funzione
    c=context("delete window.showDirectoryPicker;Object.defineProperty(window,'showDirectoryPicker',{value:undefined})");g=open_(c)
    ok('altri browser: spiega e lascia “Salva una copia di tutto”','Chrome ed Edge' in app(g).inner_text() and g.locator('dialog button:has-text("Salva una copia di tutto")').count()==1);c.close()
    ok('nessun errore',not E)
finally:srv.kill()
