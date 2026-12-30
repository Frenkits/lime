import subprocess,time,json
from playwright.sync_api import sync_playwright
# Si parte e si finisce con dist allineata ai sorgenti.
build=lambda:subprocess.run(['node','build.mjs'],check=True,capture_output=True)
build();original=open('src/styles.css').read()
srv=subprocess.Popen(['python3','-m','http.server','8765','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(accept_downloads=True);g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    seen={}
    def api(r):
        seen.update(r.request.headers);r.fulfill(json={'content':[{'type':'text','text':json.dumps({'note':'ok','files':[{'name':'main.js','content':'1'}]})}],'stop_reason':'end_turn'},headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'})
    c.route('https://api.anthropic.com/**',api);c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8765/');g.evaluate('navigator.serviceWorker.ready');g.wait_for_timeout(500)
    cdp=c.new_cdp_session(g);ok('manifest senza errori',not cdp.send('Page.getAppManifest')['errors'])
    ok('installabile',not [x for x in cdp.send('Page.getInstallabilityErrors')['installabilityErrors'] if x['errorId']!='in-incognito'])
    g.click('#bapp')
    with g.expect_download() as d:g.click('text=Esporta progetto')
    path=d.value.path();t=open(path).read();ok('export senza chiave','main.js' in t and 'usage' not in t)
    g.click('text=Chiudi');g.evaluate('localStorage.removeItem("lime")');g.reload();g.click('#bapp');g.set_input_files('input[type=file]',path);g.wait_for_timeout(300);ok('import',g.evaluate("'main.js' in JSON.parse(localStorage.lime).files"))
    c.set_offline(True);g.reload();ok('offline',g.locator('#code').count() and g.locator('#side >> text=main.js').count())
    c.set_offline(False);g.reload()
    old=open('dist/version.json').read();ok('nessun falso avviso',g.locator('#bupd').is_hidden())
    s=original;open('src/styles.css','w').write(s+'/*x*/\n');build()
    g.evaluate("dispatchEvent(new Event('focus'))");g.wait_for_selector('#bupd',state='visible');g.click('#bupd');g.wait_for_timeout(800)
    ok('aggiornamento applicato',g.locator('#bupd').is_hidden() and '/*x*/' in g.content())
    print('errori',E);b.close()
finally:
    open('src/styles.css','w').write(original);build();srv.kill()
