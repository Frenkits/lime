# Pubblicazione solo con test superati, dati conservati e promemoria, Cerca limitata, scheda in vista, freccia del pannello.
import subprocess,time,io,re
from PIL import Image
from playwright.sync_api import sync_playwright
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
w=open('.github/workflows/pubblica.yml',encoding='utf-8').read()
ok('GitHub esegue i test prima di pubblicare',0<w.find('run: npm run build')<w.find('run: npm test')<w.find('upload-pages-artifact')<w.find('deploy-pages') and 'continue-on-error' not in w and 'always()' not in w)
# Ogni file di test deve fermarsi con un errore, altrimenti la pubblicazione andrebbe avanti.
tests=re.findall(r'(test[\w]*\.(?:py|mjs))',open('package.json').read())
ok('ogni test si ferma quando fallisce',len(tests)>20 and all('assert' in open(t,encoding='utf-8').read() for t in tests))
srv=subprocess.Popen(['python3','-m','http.server','8815','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
DAY=864e5
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[]
    SPY="window.chieste=0;navigator.storage.persisted=async()=>false;navigator.storage.persist=async()=>{window.chieste++;return false}"
    def page(files=None,extra=None,vw=1366,vh=768,init=SPY):
        c=b.new_context(viewport={'width':vw,'height':vh},accept_downloads=True);c.route('https://fonts.*/**',lambda r:r.abort())
        if init:c.add_init_script(init)
        g=c.new_page();g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)))
        g.goto('http://localhost:8815/');g.wait_for_selector('#views button',state='attached')
        if files or extra:
            g.evaluate("([f,x])=>{const d=JSON.parse(localStorage.lime||'{}');if(f)Object.assign(d,{files:f,open:Object.keys(f),active:Object.keys(f)[0],snaps:[],autos:[]});Object.assign(d,x||{});localStorage.lime=JSON.stringify(d)}",[files,extra]);again(g)
        g.wait_for_timeout(800);return g
    def again(g):g.reload();g.wait_for_selector('#views button',state='attached');g.wait_for_timeout(800)
    st=lambda g:g.evaluate("JSON.parse(localStorage.lime)")
    notice=lambda g:g.locator('#toasts [data-keep]')
    now=time.time()*1000

    g=page();ok('chiede al browser di conservare i dati (anche se rifiuta, va avanti)',g.evaluate('window.chieste')==1)
    ok('la prima volta nessun promemoria',notice(g).count()==0 and st(g).get('since',0)>0)
    g=page(extra={'since':now-15*DAY});ok('dopo 14 giorni senza copia ricorda',notice(g).is_visible() and 'Non hai ancora salvato' in notice(g).inner_text())
    g.wait_for_timeout(9500);ok('il promemoria resta finché non rispondi',notice(g).is_visible())
    notice(g).locator('text=Più tardi').click();again(g);ok('"Più tardi": non ricompare',notice(g).count()==0 and st(g)['remindLater']>now-DAY)
    g=page(extra={'since':now-40*DAY,'backupAt':now-20*DAY});ok('copia vecchia: ricorda',notice(g).is_visible() and '14 giorni' in notice(g).inner_text())
    with g.expect_download() as d:notice(g).locator('text=Salva una copia').click()
    ok('salva la copia dal promemoria',d.value.suggested_filename.startswith('lime-copia-') and st(g)['backupAt']>now-DAY);again(g);ok('dopo la copia non ricorda più',notice(g).count()==0)
    g=page(extra={'since':now-40*DAY,'backupAt':now-3*DAY});ok('copia recente: nessun avviso',notice(g).count()==0)

    # Cerca
    g=page({f'src/f{i}.js':''.join(f'const e{j} = {j};\n' for j in range(300)) for i in range(150)})
    g.click('#views button:text-is("Cerca")');box=g.locator('#side input');t=time.time();box.fill('const');g.locator('#side button').first.wait_for();g.evaluate('new Promise(r=>requestAnimationFrame(()=>setTimeout(r)))');dt=time.time()-t
    print('45000 corrispondenze:',round(dt,2),'s');ok('al massimo 200 risultati',g.locator('#side button').count()==200)
    ok('dice quanti sono in tutto',g.locator('#side small:text-matches("200 di 45\\\\.000 risultati")').count()==1);ok('resta veloce',dt<2)
    box.fill('const e299 ');g.wait_for_timeout(600);ok('restringendo li mostra tutti',g.locator('#side button').count()==150 and g.locator('#side small').count()==0)
    g.locator('#side button').last.click();g.wait_for_timeout(300);ok('un risultato si apre',st(g)['active']=='src/f149.js')
    box.fill('zzz');g.wait_for_timeout(600);ok('dice quando non c’è nulla',g.locator('#side >> text=Nessun risultato.').count()==1)
    def purple(g):
        img=Image.open(io.BytesIO(g.locator('#mon .minimap').screenshot())).convert('RGB')
        q=list(img.get_flattened_data() if hasattr(img,'get_flattened_data') else img.getdata())
        return sum(1 for r,gr,bl in q if bl>110 and r>80 and bl-gr>40)/len(q)
    g.wait_for_selector('#ed.mon .view-lines');box.fill('const');g.wait_for_timeout(1500);many=purple(g);s=page({'main.js':''.join(f'const e{j} = {j};\n' for j in range(30))});s.click('#views button:text-is("Cerca")');s.fill('#side input','e7 ');s.wait_for_timeout(1500);few=purple(s)
    print('parte viola della minimappa: molti risultati',round(many,3),'pochi',round(few,3));ok('molti risultati: la minimappa resta leggibile',many<.08);ok('pochi risultati: la riga è evidenziata',few>0)

    s=page({'main.js':'const a = 1;\n'*40});s.click('#views button:text-is("Cerca")');s.fill('#side input','const');s.wait_for_timeout(1500);ok('file corto dove corrisponde ogni riga: leggibile',purple(s)<.02)

    # Scheda del file aperto sempre in vista
    tabs={f'src/file{i:02}.js':'x\n' for i in range(20)}
    VISIBLE="()=>{const t=document.querySelector('#tabs'),a=t.querySelector('.on').closest('.row').getBoundingClientRect(),r=t.getBoundingClientRect();return a.left>=r.left-1&&a.right<=r.right+1}"
    for vw,vh in ((1366,768),(390,780)):
        g=page(tabs,vw=vw,vh=vh)
        for n in ('src/file19.js','src/file00.js','src/file10.js'):
            if vw<760:g.click('#bside')
            g.click(f'#side button:text-is("{n}")');g.wait_for_timeout(300);ok(f'{vw}px: scheda di {n} in vista',g.evaluate(VISIBLE))
    g=page(tabs);g.click('#side button:text-is("src/file19.js")');g.click('#views button:text-is("Architecture Map")');g.wait_for_timeout(500);g.click('#views button:text-is("Explorer")');g.wait_for_timeout(300);ok('in vista anche tornando da Architecture Map',g.evaluate(VISIBLE))

    # La freccia del pannello non copre nessuna scheda
    for vw in (320,360,390,1366):
        g=page(vw=vw,vh=780);f=g.locator('#btabs .fold').bounding_box();ai=g.locator('#btabs button:text-is("Attività AI")')
        ai.click();g.wait_for_timeout(300);a=ai.bounding_box()
        ok(f'{vw}px: Attività AI si preme e non è coperta',a['x']>=0 and a['x']+a['width']<=f['x']+1 and f['x']+f['width']<=vw and 'on' in ai.get_attribute('class') and a['height']<45)
        if vw==390:
            x=g.locator('#btabs button:text-is("Console")');ok('a 390px le schede ci stanno tutte',g.evaluate("()=>{const l=document.querySelector('#blist');return l.scrollWidth<=l.clientWidth+1}"))
    ok('nessun errore',not E)
finally:srv.kill()
