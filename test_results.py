# Risultati della ricerca in Architecture Map: con tanti risultati le righe restano leggibili e l'elenco scorre.
import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8811','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
files={f'src/modulo{i}.js':'export const x=1\n' for i in range(60)}
# Per ogni riga: il contenuto ci sta tutto e nome e percorso sono visibili.
ROWS="""()=>[...document.querySelectorAll('.arch-results button')].map(b=>{const r=b.getBoundingClientRect(),inside=e=>{const x=e.getBoundingClientRect();return x.height>8&&x.top>=r.top-1&&x.bottom<=r.bottom+1};
return b.scrollHeight<=b.clientHeight+1&&inside(b.querySelector('span'))&&inside(b.querySelector('small'))})"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in ((1366,768),(390,780)):
        c=b.new_context(viewport={'width':w,'height':h});c.route('https://fonts.*/**',lambda r:r.abort());g=c.new_page();E=[];g.on('pageerror',lambda e:E.append(str(e)))
        g.goto('http://localhost:8811/');g.wait_for_selector('#views button',state='attached')
        g.evaluate("f=>{const d=JSON.parse(localStorage.lime||'{}');Object.assign(d,{files:f,open:['src/modulo0.js'],active:'src/modulo0.js',snaps:[]});localStorage.lime=JSON.stringify(d)}",files);g.reload();g.wait_for_selector('#views button',state='attached')
        if w<=760: g.click('#bside')
        g.click('#views button:text-is("Architecture Map")');g.wait_for_selector('.arch-cover button:text("Analyze Project")',state='attached')
        if w<=760 and not g.locator('#side input[placeholder^="Cerca file"]').is_visible(): g.click('#bside')
        q=g.locator('#side input[placeholder^="Cerca file"]')
        if g.locator('.arch-cover button:text("Analyze Project")').is_visible(): g.locator('.arch-cover button:text("Analyze Project")').dispatch_event('click')
        g.wait_for_selector('.arch-stats .stat',state='attached');q.fill('modulo');g.wait_for_timeout(500)
        rows=g.evaluate(ROWS);print(w,'risultati:',len(rows),'leggibili:',sum(rows))
        ok(f'{w}px: tanti risultati, tutte le righe leggibili',len(rows)>20 and all(rows))
        L=g.locator('.arch-results');ok(f'{w}px: l\'elenco scorre',L.evaluate('e=>e.scrollHeight>e.clientHeight+50'))
        L.evaluate('e=>e.scrollTop=e.scrollHeight');ok(f'{w}px: si arriva all\'ultimo',L.evaluate("e=>e.lastElementChild.getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom+1"))
        L.locator('button').last.click();g.wait_for_timeout(300);ok(f'{w}px: l\'ultimo si può scegliere',g.locator('.arch-side').count()>0 and not E)
        if not q.is_visible(): g.click('#bside')
        q.fill('modulo7');g.wait_for_timeout(400);r=g.evaluate(ROWS);ok(f'{w}px: un solo risultato resta leggibile',len(r)>=1 and all(r))
finally:srv.kill()
