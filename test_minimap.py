# Mini-mappa di Architecture Map: nitida, informativa, ridimensionabile, con la rotellina, senza coprire e veloce.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8809','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
files={'main.js':''.join(f"import './src/m{i}.js';\n" for i in range(12))}
for i in range(12): files[f'src/m{i}.js']=f"import '../lib/u{i%4}.js';\nexport function f{i}(){{}}\n"
for i in range(4): files[f'lib/u{i}.js']='export const x=1\n'
files['src/m0.js']+="import './m1.js';\n";files['src/m1.js']+="import './m0.js';\n"
# Conta i pixel di un colore (con tolleranza) e controlla che il disegno sia alla risoluzione dello schermo.
COUNT="""([hex,tol])=>{const c=document.querySelector('.arch-mini'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,t=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));let n=0;
for(let i=0;i<d.length;i+=4)if(d[i+3]>200&&Math.abs(d[i]-t[0])<=tol&&Math.abs(d[i+1]-t[1])<=tol&&Math.abs(d[i+2]-t[2])<=tol)n++;return n}"""
# Dove sono i pixel del bordo della zona visibile (colore principale, opaco).
FRAME="""()=>{const c=document.querySelector('.arch-mini'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=[1e9,1e9,-1,-1];
for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(d[i+3]>200&&Math.abs(d[i]-183)<30&&d[i+1]>225&&d[i+2]<90){a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)]}}return[...a,c.width,c.height]}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[]
    def page(w=1366,h=768,dpr=2,f=files,init=None):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr);c.route('https://fonts.*/**',lambda r:r.abort())
        if init:c.add_init_script(init)
        g=c.new_page();g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)));g.goto('http://localhost:8809/');g.wait_for_selector('#views button',state='attached')
        g.evaluate("f=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:['main.js'],active:'main.js',snaps:[]});localStorage.lime=JSON.stringify(d)}",f);enter(g);return g
    def enter(g):
        g.reload();g.wait_for_selector('#views button',state='attached')
        if g.viewport_size['width']<=760: g.click('#bside')
        g.click('#views button:text-is("Architecture Map")')
        g.wait_for_selector('.arch-mini,.arch-cover button:text("Analyze Project")',state='attached')
        if g.locator('.arch-cover button:text("Analyze Project")').is_visible(): g.click('.arch-cover button:text("Analyze Project")')
        g.wait_for_selector('.arch-stats .stat');g.wait_for_timeout(1200)
    box=lambda g,s:g.locator(s).bounding_box()
    count=lambda g,c,t=12:g.evaluate(COUNT,[c,t])
    shot=lambda g:g.locator('.arch-stage>canvas').first.screenshot()

    g=page()
    w,h=g.evaluate("(()=>{const c=document.querySelector('.arch-mini');return[c.width,c.height]})()")
    ok('nitida sugli schermi ad alta risoluzione',w>=430 and h>=290);ok('più grande',box(g,'.arch-mini')['width']>=218)
    x0,y0,x1,y1,W,H=g.evaluate(FRAME);ok('riquadro chiuso su tutti i lati',x0>=0 and y0>=0 and x1<W and y1<H and x1-x0>10 and y1-y0>10)
    ok('i cicli sono rossi',count(g,'#ff7b72')>20)
    before=count(g,'#f1f5ef');find=g.locator('#side input[placeholder^="Cerca file"]');find.fill('u1');g.wait_for_timeout(300);ok('mostra i risultati della ricerca',count(g,'#ffb454',20)>10)
    g.locator('#side .arch-results button').first.click();g.wait_for_timeout(400);ok('mostra il file selezionato',count(g,'#f1f5ef')>before+15)
    find.fill('');g.wait_for_timeout(300);ok('ricerca svuotata, segno tolto',count(g,'#ffb454',20)==0)
    a=g.locator('.arch-mini').screenshot();g.click('[data-menu="Vista"]');g.locator('.menu-pop [aria-label="Colora per"] button').nth(1).click();g.wait_for_timeout(400);g.keyboard.press('Escape')
    ok('segue Colora per',g.locator('.arch-mini').screenshot()!=a)
    # Rotellina e clic/trascinamento
    m=box(g,'.arch-mini');g.click('button:text-is("Adatta")');g.wait_for_timeout(300);f0=g.evaluate(FRAME);s0=shot(g)
    g.mouse.move(m['x']+m['width']/2,m['y']+m['height']/2);g.mouse.wheel(0,-900);g.wait_for_timeout(400);f1=g.evaluate(FRAME)
    ok('la rotellina fa lo zoom',shot(g)!=s0 and f1[2]-f1[0]<f0[2]-f0[0])
    s1=shot(g);g.mouse.click(m['x']+20,m['y']+20);g.wait_for_timeout(300);s2=shot(g);ok('clic sposta ancora',s2!=s1)
    g.mouse.move(m['x']+20,m['y']+20);g.mouse.down();g.mouse.move(m['x']+m['width']-20,m['y']+m['height']-20,steps=5);g.mouse.up();g.wait_for_timeout(300);ok('trascinamento sposta ancora',shot(g)!=s2)
    # Grandezze, nascosta, ricordate
    sizes=[box(g,'.arch-mini')['width']]
    for i in range(2):
        g.click('.arch-minibar [aria-label^="Grandezza"]');g.wait_for_timeout(200);sizes.append(box(g,'.arch-mini')['width'])
    ok('media, grande, piccola',sizes[1]>sizes[0]>sizes[2])
    enter(g);ok('grandezza ricordata',abs(box(g,'.arch-mini')['width']-sizes[2])<2)
    g.click('[aria-label="Nascondi la mini-mappa"]');ok('si nasconde',g.locator('.arch-mini').is_hidden());enter(g);ok('resta nascosta',g.locator('.arch-mini').is_hidden())
    g.click('[aria-label="Mostra la mini-mappa"]');g.wait_for_timeout(300);ok('si riapre con il disegno',g.locator('.arch-mini').is_visible() and count(g,'#ff7b72')>5)
    # Non copre la legenda né altri comandi
    def apart(a,c):return a['x']+a['width']<=c['x'] or c['x']+c['width']<=a['x'] or a['y']+a['height']<=c['y'] or c['y']+c['height']<=a['y']
    for w,h in ((1366,768),(390,780)):
        g=page(w,h)
        for size in range(3):
            g.click('.arch-legend summary');g.wait_for_timeout(200)
            ok(f'{w}px, grandezza {size}: legenda aperta libera',apart(box(g,'.arch-minibox'),box(g,'.arch-legend')))
            ok(f'{w}px, grandezza {size}: dentro la mappa',box(g,'.arch-minibox')['x']>=box(g,'.arch-stage')['x'] and box(g,'.arch-minibox')['y']>=box(g,'.arch-stage')['y'])
            g.click('.arch-legend summary');g.click('.arch-minibar [aria-label^="Grandezza"]');g.wait_for_timeout(200)
    # Veloce: spostandosi i punti non vengono ridisegnati
    big={f'd{i//50}/f{i}.js':f"import './f{i+1}.js';\n" if i%50<49 else 'export const x=1\n' for i in range(600)}
    g=page(f=big,init="window.punti=0;const o=CanvasRenderingContext2D.prototype.fillRect;CanvasRenderingContext2D.prototype.fillRect=function(...a){if(!this.canvas.isConnected)window.punti++;return o.apply(this,a)}")
    g.click('button:text-is("File Map")');g.wait_for_timeout(2500);g.evaluate('window.punti=0');s=box(g,'.arch-stage')
    g.mouse.move(s['x']+40,s['y']+60);g.mouse.down();t=time.time();g.mouse.move(s['x']+340,s['y']+260,steps=60);g.mouse.up();g.wait_for_timeout(300)
    print('600 file, 60 spostamenti:',round(time.time()-t,2),'s, punti ridisegnati:',g.evaluate('window.punti'))
    ok('spostandosi i punti non si ridisegnano',g.evaluate('window.punti')==0)
    ok('nessun errore',not E)
finally:srv.kill()
