# Fase 1: i file dei progetti nella memoria grande del browser. Nessuna perdita, nessun cambiamento visibile.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8817','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
# Legge la memoria grande: per ogni progetto i suoi file nell'ordine salvato.
READ="""()=>new Promise((done,no)=>{const r=indexedDB.open('lime-files');r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction(['files','index','meta']),
ik=t.objectStore('index').getAllKeys(),iv=t.objectStore('index').getAll(),fk=t.objectStore('files').getAllKeys(),fv=t.objectStore('files').getAll(),id=t.objectStore('meta').get('id'),before=t.objectStore('meta').get('prima');
t.oncomplete=()=>{const m=new Map(fk.result.map((k,i)=>[JSON.stringify(k),fv.result[i]]));d.close();done({id:id.result,before:before.result||null,projects:Object.fromEntries(ik.result.map((p,i)=>[p,Object.fromEntries(iv.result[i].map(n=>[n,m.get(JSON.stringify([p,n]))]))]))})}}})"""
LS="JSON.parse(localStorage.lime)"
big=lambda tag,n=30:{f'src/{tag}{i}.js':f'// {tag} {i}\n'+'const riga = "xxxxxxxxxxxxxxxx";\n'*3000 for i in range(n)}
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[]
    def context(init=None):
        c=b.new_context(viewport={'width':1366,'height':768},accept_downloads=True);c.route('https://fonts.*/**',lambda r:r.abort())
        if init:c.add_init_script(init)
        return c
    def open_(c):
        g=c.new_page();g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)));g.goto('http://localhost:8817/');ready(g);return g
    def ready(g):g.wait_for_selector('#side button',state='attached');g.wait_for_timeout(900)
    def again(g):g.reload();ready(g)
    ls=lambda g:g.evaluate(LS)
    idb=lambda g:g.evaluate(READ)
    def seed(g,files,extra=None):
        g.evaluate("([f,x])=>{const d=JSON.parse(localStorage.lime);Object.assign(d,{files:f,open:[Object.keys(f)[0]],active:Object.keys(f)[0],snaps:[],autos:[]},x||{});delete d.$big;localStorage.lime=JSON.stringify(d)}",[files,extra]);again(g)
    def write(g,name,text):
        g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[name,text])
    def content(g,name):return g.evaluate("n=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n)?.getValue()",name)
    def names(g):return g.evaluate("window.limeMonaco.editor.getModels().map(m=>m.uri.path.slice(1)).sort()")

    # Primo avvio con dati della versione di prima
    old={'files':{'a.js':'const a = 1;\n','b/c.txt':'ciao àèì\n'},'open':['a.js'],'active':'a.js','autos':[],'snaps':[],'log':[],'set':{'accent':'#B7FF35','size':16},
         'project':{'id':'p1','name':'Vecchio'},'git':None,'projects':{'p2':{'name':'Altro','data':{'files':{'z.js':'z\n'},'open':['z.js'],'active':'z.js','autos':[],'snaps':[],'set':{'accent':'#B7FF35','size':14},'log':[],'git':None}}}}
    c=context(f"if(!localStorage.lime)localStorage.lime={json.dumps(json.dumps(old))}");g=open_(c);d=idb(g);s=ls(g)
    ok('primo avvio: tutti i progetti copiati nella memoria grande',d['projects']=={'p1':old['files'],'p2':{'z.js':'z\n'}})
    ok('messa da parte la copia di come erano prima',json.loads(d['before'])==old)
    ok('progetti piccoli: restano anche nel vecchio posto, impostazioni intatte',s['files']==old['files'] and s['set']['size']==16 and s['projects']['p2']['data']['files']=={'z.js':'z\n'} and '$big' not in s)
    write(g,'a.js','const a = 2;\n');g.wait_for_timeout(700);ok('una modifica arriva in entrambi',ls(g)['files']['a.js']=='const a = 2;\n' and idb(g)['projects']['p1']['a.js']=='const a = 2;\n')
    g.close();c.close()

    # Progetti più grandi della vecchia memoria
    c=context();g=open_(c);seed(g,{'main.js':'const x = 1;\n'})
    total=big('uno',60);size=sum(map(len,total.values()));print('caratteri',size);assert size>5_000_000
    g.evaluate("f=>new Promise(done=>{const blob=new Blob([JSON.stringify({lime:1,name:'Grande',files:f})]);const dt=new DataTransfer();dt.items.add(new File([blob],'grande.json'));document.querySelector('#bapp').click();const i=document.querySelector('#dlg input[type=file]');i.files=dt.files;i.dispatchEvent(new Event('change'));setTimeout(done,2500)})",total)
    s=ls(g);ok('progetto più grande di 5 MB: importato',s['project']['name']=='Grande' and len(idb(g)['projects'][s['project']['id']])==60)
    ok('nel vecchio posto resta solo il necessario',s.get('$big') and s['files']=={} and len(g.evaluate('localStorage.lime'))<200_000)
    g.click('#mon .view-lines',force=True);t=time.time();g.keyboard.type('abcdefghij'*3);g.evaluate('1');dt=time.time()-t;print('6 MB di progetto, 30 tasti:',round(dt,2),'s');ok('scrivere resta veloce',dt<6);write(g,g.evaluate("JSON.parse(localStorage.lime).active"),total[g.evaluate("JSON.parse(localStorage.lime).active")]);g.wait_for_timeout(700)
    again(g);ok('ricaricando i file ci sono tutti, identici',names(g)==sorted(total) and content(g,'src/uno59.js')==total['src/uno59.js'])
    write(g,'src/uno3.js','modificato\n');g.reload();ready(g);ok('modifica e ricarica immediata: non si perde',content(g,'src/uno3.js')=='modificato\n')
    # Chiusura prima che la memoria grande abbia scritto: resta la nota nel vecchio posto
    g.evaluate("()=>{IDBDatabase.prototype.transaction=function(){throw new Error('bloccata')}}");write(g,'src/uno4.js','ultimo tasto\n');g.wait_for_timeout(700)
    ok('se la memoria grande non scrive, la modifica resta nel vecchio posto',any(x[1]=='src/uno4.js' for x in ls(g)['$pending']['put']))
    again(g);ok('e si ritrova alla riapertura',content(g,'src/uno4.js')=='ultimo tasto\n' and idb(g)['projects'][ls(g)['project']['id']]['src/uno4.js']=='ultimo tasto\n')
    # Nuovo file, rinomina, eliminazione
    g.click('#btabs >> text=Terminale')
    for cmd in ('touch nuovo.js','mv src/uno5.js spostato.js','rm src/uno6.js'):
        g.fill('#cli',cmd);g.press('#cli','Enter')
    g.click('dialog button:has-text("Conferma")');g.wait_for_timeout(700);again(g)
    n=names(g);ok('nuovo, spostato ed eliminato restano tali',{'nuovo.js','spostato.js'}<=set(n) and 'src/uno5.js' not in n and 'src/uno6.js' not in n and content(g,'spostato.js')==total['src/uno5.js'])
    # Cambio progetto e snapshot
    pid=ls(g)['project']['id'];g.select_option('#project','p1');g.wait_for_timeout(1200);ok('si cambia progetto',content(g,'main.js')=='const x = 1;\n')
    g.select_option('#project',pid);g.wait_for_timeout(1200);ok('e si torna a quello grande',content(g,'src/uno59.js')==total['src/uno59.js'])
    g.click('#views >> text=Snapshot');g.click('#side >> text=Crea snapshot');g.wait_for_timeout(2500);write(g,'spostato.js','dopo\n')
    g.locator('#side button',has_text='Manuale').first.click();g.click('dialog button:has-text("Conferma")');g.wait_for_timeout(1500);ok('lo snapshot si ripristina',content(g,'spostato.js')==total['src/uno5.js'])
    # Copia di tutto e ripristino in un browser vuoto
    g.click('#bapp')
    with g.expect_download() as dl:g.click('dialog button:has-text("Salva una copia di tutto")')
    copy=json.load(open(dl.value.path()));pj={x['name']:x for x in copy['projects']}
    ok('la copia di tutto contiene i file grandi',len(pj['Grande']['files'])==60 and pj['Grande']['files']['src/uno3.js']=='modificato\n')
    c2=context();h=open_(c2);h.click('#bapp');
    with h.expect_file_chooser() as fc:h.click('dialog button:has-text("Ripristina una copia")')
    fc.value.set_files(dl.value.path())
    h.wait_for_timeout(1000)
    if h.locator('dialog[open] button.p').count():h.locator('dialog[open] button.p').click()
    h.wait_for_timeout(3000);again(h);projects=idb(h)['projects'];ok('il ripristino rimette anche i progetti grandi',any(len(v)==60 and v.get('src/uno3.js')=='modificato\n' for v in projects.values()))
    # Eliminare un progetto toglie solo i suoi file
    g.select_option('#project','+manage');g.locator('dialog .row',has_text='Grande').locator('text=Elimina').click();g.click('dialog button:has-text("Conferma")');g.wait_for_timeout(1500)
    d=idb(g);s=ls(g);ok('eliminato il progetto grande, gli altri restano',pid not in d['projects'] and d['projects']['p1']=={'main.js':'const x = 1;\n'} and s['files']=={'main.js':'const x = 1;\n'} and '$big' not in s)
    c.close();c2.close()

    # Se la memoria grande non c'è, tutto funziona come prima
    c=context("Object.defineProperty(window,'indexedDB',{value:{open(){const r={};setTimeout(()=>r.onerror&&r.onerror());return r},deleteDatabase(){}}})");g=open_(c)
    write(g,'main.js','senza archivio\n');again(g);ok('senza memoria grande si salva nel vecchio posto',ls(g)['files']['main.js']=='senza archivio\n');c.close()
    # Se i file grandi non si leggono, non si scrive sopra niente
    c=context();g=open_(c);seed(g,big('due',25));g.wait_for_timeout(1500);before=g.evaluate('localStorage.lime');ok('secondo progetto grande',ls(g).get('$big'))
    g.evaluate("new Promise(d=>{const r=indexedDB.deleteDatabase('lime-files');r.onsuccess=r.onblocked=()=>d()})");g.reload();g.wait_for_selector('dialog[open]');g.wait_for_timeout(800)
    ok('file illeggibili: avviso e nessuna scrittura','Non riesco a leggere' in g.inner_text('#dlg') and g.evaluate('localStorage.lime')==before);c.close()
    ok('nessun errore',not E)
finally:srv.kill()
