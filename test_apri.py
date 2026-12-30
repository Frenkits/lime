# Fase 2: "Apri dal PC". Si usa una cartella vera su disco e si controlla che resti identica.
import subprocess,time,json,tempfile,pathlib,hashlib
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8819','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v),flush=True);assert v,n
root=pathlib.Path(tempfile.mkdtemp())/'mio-sito'
def put(n,data):
    f=root/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data if isinstance(data,bytes) else data.encode())
put('index.html','<h1>Città</h1>\n');put('src/app.js','const a = 1;\r\n');put('bom.txt',b'\xef\xbb\xbfciao')
put('node_modules/x/index.js','no');put('.git/config','no');put('foto.png',b'\x89PNG\x00\x00');put('vecchio.txt',b'perch\xe9');put('grande.txt','x'*(2*1024*1024+1))
put('.env','PASSWORD=segreta\n');put('.env.example','PASSWORD=\n');put('config.js','const k="ghp_'+'a'*36+'";\n')
print_=lambda:{str(f.relative_to(root)):hashlib.md5(f.read_bytes()).hexdigest() for f in root.rglob('*') if f.is_file()}
before=print_()
try:
  with sync_playwright() as p:
    b=p.chromium.launch();E=[];c=b.new_context(viewport={'width':1366,'height':768});c.route('https://fonts.*/**',lambda r:r.abort())
    g=c.new_page();g.on('pageerror',lambda e:None if 'listener LEAK' in str(e) else E.append(str(e)));g.goto('http://localhost:8819/');g.wait_for_selector('#ed.mon .view-lines');g.wait_for_timeout(900)
    state=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    dlg=lambda:g.locator('#dlg').inner_text()
    count=lambda:g.locator('#project option').count()
    def pick(button,files):
        g.click('#bapp');g.click('dialog button:text-is("Apri dal PC")')
        with g.expect_file_chooser() as f:g.click(f'dialog button:has-text("{button}")')
        f.value.set_files(files);g.locator('dialog button:has-text("Crea progetto")').wait_for()
    mine=state()['files'];n=count()
    pick('Scegli una cartella',str(root));t=dlg()
    ok('dice quanti file entrano e quanto pesano','Entrano 4 file' in t and ('byte' in t or 'KB' in t))
    ok('dice cosa resta fuori e perché',all(x in t for x in['cartella node_modules','cartella .git','non sono testo','troppo grandi']))
    ok('avvisa per chiavi e password, ma non per il file di esempio',g.locator('dialog label').count()==2 and '.env' in t and 'config.js' in t)
    ok('propone il nome della cartella',g.locator('dialog input[aria-label="Nome del nuovo progetto"]').input_value()=='mio-sito')
    g.click('dialog button:has-text("Annulla")');ok('annullando non cambia nulla',count()==n and state()['files']==mine)
    pick('Scegli una cartella',str(root));g.click('dialog button:has-text("Crea progetto")');g.wait_for_timeout(1500);s=state()
    ok('crea un progetto nuovo',count()==n+1 and s['project']['name']=='mio-sito')
    ok('con le cartelle al loro posto e senza gli esclusi',sorted(s['files'])==['.env.example','bom.txt','index.html','src/app.js'])
    ok('testo identico, accenti e a capo compresi',s['files']['index.html']=='<h1>Città</h1>\n' and s['files']['src/app.js']=='const a = 1;\r\n' and s['files']['bom.txt']=='ciao')
    ok('apre index.html',s['active']=='index.html')
    ok('il progetto di prima è intatto',any(x['data']['files']==mine for x in s['projects'].values()))
    pick('Scegli una cartella',str(root));g.locator('dialog label:has-text("config.js") input').check();ok('spuntando, il conto si aggiorna','Entrano 5 file' in dlg())
    g.click('dialog button:has-text("Crea progetto")');g.wait_for_timeout(1500);s=state()
    ok('mai sopra un progetto esistente',s['project']['name']=='mio-sito 2' and count()==n+2 and 'config.js' in s['files'] and '.env' not in s['files'])
    pick('Scegli dei file',[str(root/'index.html'),str(root/'src/app.js')]);g.click('dialog button:has-text("Crea progetto")');g.wait_for_timeout(1500)
    ok('anche singoli file',sorted(state()['files'])==['app.js','index.html'] and state()['project']['name']=='Importato')
    pick('Scegli dei file',[str(root/'foto.png')]);ok('se non entra nulla, non si può creare',g.locator('dialog button:has-text("Crea progetto")').is_disabled());g.click('dialog button:has-text("Annulla")')
    big=root.parent/'tanti'
    for i in range(2100):
        big.mkdir(exist_ok=True);(big/f'f{i}.txt').write_text('a')
    pick('Scegli una cartella',str(big));ok('avvisa se i file sono tanti','molto grande' in dlg());g.click('dialog button:has-text("Annulla")')
    g.keyboard.press('Control+k');g.keyboard.type('Apri dal PC');g.keyboard.press('Enter');ok('il comando c’è anche in Ctrl+K',g.locator('dialog button:has-text("Scegli una cartella")').is_visible())
    ok('i file sul PC sono rimasti identici',print_()==before)
    ok('nessun errore',not E)
finally:srv.kill()
