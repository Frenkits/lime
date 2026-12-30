# Mini-mappa del codice (editor): accesa di serie, stile, segni colorati, comandi, navigazione, schermi stretti, file grandi.
import subprocess,time,io
from PIL import Image
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8812','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
text=''.join(f'const valore{i} = {i}; // riga numero {i}\n' for i in range(1,61))
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[]
    def page(set_=None,w=1366,h=768,files=None):
        c=b.new_context(viewport={'width':w,'height':h});c.route('https://fonts.*/**',lambda r:r.abort());g=c.new_page()
        g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)))
        g.goto('http://localhost:8812/');g.wait_for_selector('#views button',state='attached')
        g.evaluate("([f,s])=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:['main.js'],active:'main.js',snaps:[],autos:[]});d.set={accent:'#B7FF35',size:14,...s};localStorage.lime=JSON.stringify(d)}",[files or {'main.js':text},set_ or {}])
        g.reload();g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(1200);return g
    def again(g):
        g.reload();g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(1200)
    width=lambda g:(g.locator('#mon .minimap').bounding_box() or {'width':0})['width']
    st=lambda g:g.evaluate("JSON.parse(localStorage.lime).set")
    def count(g,hexc,tol=40):
        img=Image.open(io.BytesIO(g.locator('#mon .minimap').screenshot())).convert('RGB');t=[int(hexc[i:i+2],16) for i in (1,3,5)]
        return sum(1 for q in list(img.get_flattened_data() if hasattr(img,"get_flattened_data") else img.getdata()) if all(abs(q[i]-t[i])<=tol for i in range(3)))
    wait=lambda g:g.wait_for_timeout(900)
    setv=lambda g,v:g.evaluate("v=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/main.js').setValue(v)",v)
    top=lambda g:g.locator('#mon .view-lines .view-line').evaluate_all("l=>l.map(e=>[parseFloat(e.style.top),e.textContent]).sort((a,b)=>a[0]-b[0])[0][1]")

    g=page();ok('accesa di serie',width(g)>50)
    ok('sfondo del tema',count(g,'#0b0e0c',3)>2000)
    g.mouse.move(5,5);ok('zona visibile evidenziata anche senza mouse',g.locator('#mon .minimap-slider').evaluate("e=>getComputedStyle(e).opacity")!='0' and g.locator('#mon .minimap-slider-horizontal').evaluate("e=>getComputedStyle(e).backgroundColor").startswith('rgba(183, 255, 53'))
    # Spenta resta spenta
    g.click('[aria-label="Nascondi la mini-mappa del codice"]');wait(g);ok('si nasconde dall’editor',width(g)==0);again(g);ok('resta spenta',width(g)==0 and st(g)['minimap'] is False)
    g.click('#views button:text-is("Stile")');ok('in Stile risulta spenta',not g.get_by_label('Minimappa',exact=True).is_checked())
    g.click('[aria-label="Mostra la mini-mappa del codice"]');wait(g);ok('si riapre',width(g)>50 and g.get_by_label('Minimappa',exact=True).is_checked())
    ok('chi l’aveva spenta la trova spenta',width(page({'minimap':False}))==0)
    # Grandezze
    sizes={}
    for _ in range(3):
        g.locator('[aria-label^="Grandezza della mini-mappa del codice"]').click();wait(g);sizes[st(g)['miniSize']]=width(g)
    print('larghezze',sizes);ok('piccola, media, grande',sizes['s']<sizes['m']<sizes['l'])
    g.locator('[aria-label^="Grandezza"]').click();wait(g);kept=(st(g)['miniSize'],width(g));again(g);ok('grandezza ricordata',(st(g)['miniSize'],width(g))==kept)
    # Lettere o blocchetti
    g=page();a=g.locator('#mon .minimap').screenshot();g.click('#views button:text-is("Stile")');g.get_by_label('Minimappa a blocchetti').check();wait(g)
    ok('lettere o blocchetti',g.locator('#mon .minimap').screenshot()!=a and st(g)['miniBlocks'] is True)
    # Segni: ricerca, selezione, errori, avvisi
    g=page();ok('nessun viola senza ricerca',count(g,'#d59bff')<5)
    g.click('#views button:text-is("Cerca")');g.fill('#side input','valore3');wait(g);ok('mostra i risultati di Cerca',count(g,'#d59bff',60)>20)
    g.fill('#side input','');wait(g);ok('ricerca svuotata, segni tolti',count(g,'#d59bff')<5)
    g.fill('#side input','valore3');wait(g);g.click('#views button:text-is("Explorer")');wait(g);ok('uscendo da Cerca i segni spariscono',count(g,'#d59bff')<5)
    s0=g.locator('#mon .minimap').screenshot();g.click('#mon .view-line >> nth=4');g.keyboard.press('Home');g.keyboard.press('Shift+ArrowDown');g.keyboard.press('Shift+ArrowDown');wait(g);ok('mostra il testo selezionato',g.locator('#mon .minimap').screenshot()!=s0)
    r0=count(g,'#ff7b72');setv(g,'const a = ;\n'+text);g.wait_for_selector('#mon .squiggly-error',state='attached',timeout=30000);wait(g);ok('mostra gli errori in rosso',count(g,'#ff7b72')>r0+10)
    # Righe nuove e cambiate rispetto all'ultimo commit
    g=page();ok('senza commit nessun segno',count(g,'#80D923',25)<3 and count(g,'#5fd4ff')<3)
    g.click('#views >> text=Git');g.locator('#side button',has_text='Inizializza Git').click();g.fill('dialog input[aria-label=Nome]','Prova');g.click('dialog button:has-text("Continua")')
    g.locator('#side button',has_text='Primo commit').wait_for();wait(g);ok('appena fatto il commit nessun segno',count(g,'#5fd4ff')<3)
    lines=text.split('\n');lines[4]='const cambiata = 1;';lines.insert(20,'const nuova = 2;');lines.insert(21,'const nuova2 = 3;')
    setv(g,'\n'.join(lines));g.wait_for_timeout(1500);green,blue=count(g,'#80D923',25),count(g,'#5fd4ff');print('pixel verdi',green,'azzurri',blue)
    ok('righe cambiate in azzurro',blue>0);ok('righe nuove in verde',green>0)
    m_=g.locator('#side input[aria-label="Messaggio del commit"]');m_.fill('secondo');m_.press('Enter');g.locator('#side button',has_text='secondo').wait_for();g.wait_for_timeout(1500)
    ok('dopo il commit i segni spariscono',count(g,'#5fd4ff')<3 and count(g,'#80D923',25)<3)
    again(g);setv(g,'const x = 0;\n'+'\n'.join(lines));g.wait_for_timeout(1800);ok('segni anche dopo aver ricaricato',count(g,'#80D923',25)>0)
    # Clic, trascinamento, rotellina
    g=page(files={'main.js':''.join(f'// riga {i}\n' for i in range(1,2001))});m=g.locator('#mon .minimap').bounding_box();x=m['x']+m['width']/2
    t0=top(g);g.mouse.click(x,m['y']+m['height']*.7);wait(g);t1=top(g);ok('clic sposta nel codice',t1!=t0)
    s=g.locator('#mon .minimap-slider').bounding_box();g.mouse.move(x,s['y']+s['height']/2);g.mouse.down();g.mouse.move(x,s['y']+s['height']/2-120,steps=8);g.mouse.up();wait(g);t2=top(g);ok('trascinamento sposta',t2!=t1)
    g.mouse.move(x,m['y']+m['height']/2);g.mouse.wheel(0,600);wait(g);ok('rotellina scorre',top(g)!=t2)
    # File grande: i segni arrivano dopo la pausa e scrivere resta veloce
    big=''.join(f'// riga {i}\n' for i in range(20000));g=page(files={'main.js':big});g.click('#mon .view-line >> nth=2');t=time.time();g.keyboard.type('abcdefghij'*3,delay=0);dt=time.time()-t
    print('20000 righe, 30 tasti:',round(dt,2),'s');ok('file grande veloce',dt<6 and width(g)>50)
    # Schermo stretto
    g=page(w=780,h=700);ok('stretto: si nasconde da sola',width(g)==0 and g.locator('.edmini').is_hidden() and 'minimap' not in st(g))
    g.set_viewport_size({'width':1366,'height':768});wait(g);ok('allargando ritorna',width(g)>50)
    g.click('#views >> text=Architecture Map');wait(g);g.click('#views >> text=Explorer');wait(g);ok('torna dopo Architecture Map',width(g)>50)
    ok('nessun errore',not E)
finally:srv.kill()
