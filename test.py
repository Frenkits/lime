from playwright.sync_api import sync_playwright
html=open('dist/lime.html').read()
mock="window.claude={use:async()=>async()=>({text:JSON.stringify({note:'ok',files:[{name:'ai.js',content:'1'}]})})}"
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)));g.on('console',lambda m:m.type=='error' and 'ERR_FAILED' not in m.text and E.append(m.text))
    g.add_init_script(mock)
    g.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html') if r.request.url=='http://lime.test/' else r.abort())
    g.goto('http://lime.test/')
    def ok(n,v):
        print(n,bool(v));assert v,n
    g.click('#brun');g.wait_for_timeout(1200);ok('run',g.locator('#out >> text=Totale: 5').count())
    g.click('#btabs >> text=Terminale');g.fill('#cli','run index.html');g.press('#cli','Enter');g.wait_for_timeout(1200);ok('html',g.frame_locator('iframe').locator('h1').count())
    g.click('#bsave');g.wait_for_timeout(1500);ok('auto',g.evaluate("localStorage.lime.includes('automation:completed')"))
    g.keyboard.press('Control+Shift+P');g.keyboard.type('trova');g.keyboard.press('Enter');g.click('text=Applica modifiche');ok('ai+diff',g.locator('#tabs >> text=ai.js').count())
    g.click('#side >> text=Nuovo file') if g.locator('#side >> text=Nuovo file').count() else None
    g.fill('dialog input','n.js');g.click('text=Crea file');ok('file',g.locator('#tabs >> text=n.js').count())
    g.click('#views >> text=Snapshot');g.locator('#side >> text=Ripristina').first.click();g.click('text=Conferma');ok('restore',g.locator('#tabs >> text=ai.js').count()==0)
    g.click('#bcc');ok('dashboard',g.locator('.card').count()==7)
    g.locator('.card >> text=Nascondi').first.click();g.reload();g.click('#bcc');ok('layout salvato',g.locator('.card.off').count()==1)
    g.click('text=Ripristina layout');ok('reset',g.locator('.card.off').count()==0)
    g.set_viewport_size({'width':390,'height':800});ok('mobile',g.evaluate('document.body.scrollWidth<=390'))
    print('errori',E);b.close()
