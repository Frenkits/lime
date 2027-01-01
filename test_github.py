# GitHub finto ma con dentro Git vero: ogni chiamata dell'API scrive in un repository bare.
import subprocess,time,json,os,re,shutil,tempfile,base64,urllib.parse
from playwright.sync_api import sync_playwright
ROOT=tempfile.mkdtemp();TOKEN='ghp_prova123';repos={};calls=[]
def git(repo,*a,data=None,env=None,check=True):
    r=subprocess.run(['git','--git-dir',repos[repo],*a],input=data,capture_output=True,env={**os.environ,**(env or {})})
    if check and r.returncode:raise RuntimeError(r.stderr)
    return r.stdout.decode().rstrip('\n') if check else r
def who(n,d):return{'GIT_AUTHOR_NAME':n,'GIT_AUTHOR_EMAIL':'a@b','GIT_COMMITTER_NAME':n,'GIT_COMMITTER_EMAIL':'a@b','GIT_AUTHOR_DATE':d,'GIT_COMMITTER_DATE':d}
def tree(repo,files):
    env={'GIT_INDEX_FILE':os.path.join(ROOT,'index')}
    if os.path.exists(env['GIT_INDEX_FILE']):os.remove(env['GIT_INDEX_FILE'])
    for path,content in files:
        sha=git(repo,'hash-object','-w','--stdin',data=content.encode());git(repo,'update-index','--add','--cacheinfo',f'100644,{sha},{path}',env=env)
    return git(repo,'write-tree',env=env)
def create(name):
    repos[name]=os.path.join(ROOT,name+'.git');subprocess.run(['git','init','--bare','-q','-b','main',repos[name]],check=True)
    c=git(name,'commit-tree',tree(name,[('README.md','# '+name+'\n')]),'-m','Initial commit',env=who('GitHub','2026-01-01T00:00:00Z'));git(name,'update-ref','refs/heads/main',c)
def handle(method,path,body):
    if path=='/user':return 200,{'login':'prova','id':7,'name':'Prova'}
    if path=='/user/repos':
        create(body['name']);return 201,{'name':body['name'],'owner':{'login':'prova'},'html_url':'https://github.com/prova/'+body['name'],'private':body['private'],'default_branch':'main'}
    m=re.match(r'/repos/prova/([^/]+)(.*)',path);name,rest=m[1],urllib.parse.unquote(m[2].split('?')[0])
    if name not in repos:return 404,{'message':'Not Found'}
    if not rest:return 200,{'name':name}
    if rest.startswith('/git/ref/heads/'):
        r=git(name,'rev-parse','--verify','-q','refs/heads/'+rest[15:],check=False)
        return (200,{'object':{'sha':r.stdout.decode().strip()}}) if r.returncode==0 else (404,{'message':'Not Found'})
    if rest=='/git/trees':return 201,{'sha':tree(name,[(e['path'],e['content']) for e in body['tree']])}
    if rest=='/git/commits':
        a=body['author'];args=[x for p in body['parents'] for x in('-p',p)]
        return 201,{'sha':git(name,'commit-tree',body['tree'],*args,data=body['message'].encode(),env=who(a['name'],a['date']))}
    if rest=='/git/refs':git(name,'update-ref',body['ref'],body['sha']);return 201,{}
    if rest.startswith('/git/refs/heads/'):
        ref='refs/heads/'+rest[16:]
        if not body['force'] and git(name,'merge-base','--is-ancestor',ref,body['sha'],check=False).returncode:return 422,{'message':'Update is not a fast forward'}
        git(name,'update-ref',ref,body['sha']);return 200,{}
    if rest.startswith('/git/commits/'):
        sha=rest[13:];t,p,an,ae,ad,msg=git(name,'show','-s','--format=%T%x00%P%x00%an%x00%ae%x00%aI%x00%B',sha).split('\0',5)
        a={'name':an,'email':ae,'date':ad};return 200,{'sha':sha,'tree':{'sha':t},'parents':[{'sha':x} for x in p.split()],'author':a,'committer':a,'message':msg.rstrip('\n')}
    if rest.startswith('/git/trees/'):
        out=[]
        for line in git(name,'ls-tree','-r','-t',rest[11:]).split('\n'):
            meta,p=line.split('\t');mode,typ,sha=meta.split();out.append({'path':p,'mode':mode,'type':typ,'sha':sha})
        return 200,{'tree':out,'truncated':False}
    if rest.startswith('/git/blobs/'):
        raw=subprocess.run(['git','--git-dir',repos[name],'cat-file','blob',rest[11:]],capture_output=True).stdout
        return 200,{'content':base64.encodebytes(raw).decode(),'encoding':'base64'}
    return 404,{'message':'Not Found'}
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,accept','access-control-allow-methods':'GET,POST,PATCH'}
def api(route):
    q=route.request;u=urllib.parse.urlsplit(q.url)
    if q.method=='OPTIONS':return route.fulfill(status=204,headers=CORS)
    calls.append((q.method,u.path))
    if q.headers.get('authorization')!='Bearer '+TOKEN:return route.fulfill(status=401,json={'message':'Bad credentials'},headers=CORS)
    status,data=handle(q.method,u.path,q.post_data_json if q.post_data else None);route.fulfill(status=status,json=data,headers=CORS)
def external_commit(repo,path,content,message):
    env={'GIT_INDEX_FILE':os.path.join(ROOT,'index2')};git(repo,'read-tree','main',env=env)
    sha=git(repo,'hash-object','-w','--stdin',data=content.encode());git(repo,'update-index','--add','--cacheinfo',f'100644,{sha},{path}',env=env)
    c=git(repo,'commit-tree',git(repo,'write-tree',env=env),'-p','main','-m',message,env=who('Altro','2026-12-29T20:00:00+01:00'));git(repo,'update-ref','refs/heads/main',c)
srv=subprocess.Popen(['python3','-m','http.server','8773','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
try:
  create('esistente')
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800});g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    c.route('https://fonts.*/**',lambda r:r.abort());c.route('https://api.github.com/**',api)
    g.goto('http://localhost:8773/');g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    edit=lambda n,t:g.evaluate("([n,t])=>window.limeMonaco.editor.getModels().find(m=>m.uri.path==='/'+n).setValue(t)",[n,t])
    btn=lambda t:g.locator('#side button',has_text=t)
    said=lambda t:g.wait_for_function("t=>[...document.querySelectorAll('#out pre')].some(p=>!p.textContent.startsWith('>')&&p.textContent.includes(t))",arg=t,timeout=15000)
    def console(t):
        g.click('#btabs >> text=Console');said(t)
    def term(cmd,expect):
        g.click('#btabs >> text=Terminale');g.fill('#cli','clear');g.press('#cli','Enter');g.wait_for_timeout(100);g.fill('#cli',cmd);g.press('#cli','Enter');said(expect);g.wait_for_timeout(150)
    def commit(msg):
        g.fill('#side input[aria-label="Messaggio del commit"]',msg);g.press('#side input[aria-label="Messaggio del commit"]','Enter');btn(msg).wait_for()
    g.click('#views >> text=Git');btn('Collega GitHub').click()
    g.fill('dialog input[aria-label="Token di GitHub"]','sbagliato');g.click('dialog button:has-text("Collega")');g.wait_for_selector('dialog >> text=non è valido');ok('token sbagliato rifiutato',1)
    g.fill('dialog input[aria-label="Token di GitHub"]',TOKEN);g.click('dialog button:has-text("Collega")');btn('Crea repository su GitHub').wait_for();ok('account collegato',S()['github']['login']=='prova')
    btn('Crea repository su GitHub').click();name='dialog input[aria-label="Nome del repository"]';create_btn=g.locator('dialog button:has-text("Crea repository")')
    g.fill(name,'esistente');g.wait_for_selector('dialog >> text=Hai già un repository');ok('nome occupato',create_btn.is_disabled())
    g.fill(name,'..');g.wait_for_selector('dialog >> text=Nome non valido');ok('nome non valido',create_btn.is_disabled())
    g.fill(name,'Il mio sito!');g.wait_for_selector('dialog >> text=prova/Il-mio-sito- è disponibile');ok('nome corretto come su GitHub',not create_btn.is_disabled())
    g.fill(name,'sito');g.wait_for_selector('dialog >> text=prova/sito è disponibile');create_btn.click();btn('Push').wait_for()
    s=S();ok('repository creato e Git inizializzato',s['git']['remote']['repo']=='sito' and s['git']['remote']['private'] and 'sito' in repos)
    ok('nessun push senza chiederlo',git('sito','log','--format=%s','main')=='Initial commit' and btn('Push (1)').count())
    btn('Push').click();console('Push completato')
    ok('push iniziale',git('sito','log','--format=%s','main')=='Primo commit' and git('sito','show','main:main.js')+'\n'==S()['files']['main.js'])
    ok('autore GitHub',git('sito','log','-1','--format=%an','main')=='Prova')
    # git add: entra solo il file spuntato
    html=S()['files']['index.html'];edit('main.js','const uno=1;\n');edit('index.html','<p>non ancora</p>\n')
    g.wait_for_selector('#side input[aria-label="Aggiungi main.js"]');g.wait_for_timeout(700);g.check('#side input[aria-label="Aggiungi main.js"]');btn('Commit (1 file)').wait_for()
    commit('solo main');g.evaluate("document.querySelector('#out').replaceChildren()");btn('Push (1)').click();g.wait_for_function("()=>true");btn('Push').filter(has_text=re.compile('^Push$')).wait_for()
    ok('commit del solo file aggiunto',git('sito','show','main:main.js')=='const uno=1;' and git('sito','show','main:index.html')+'\n'==html)
    term('git add .','Aggiunti: index.html');term('git commit -m "ora la pagina"','Commit ');term('git push','Inviati 1 commit');ok('add, commit e push dal terminale',git('sito','show','main:index.html')=='<p>non ancora</p>')
    term('git push','già aggiornato');ok('push ripetuto',1)
    # qualcuno cambia il repository su GitHub
    external_commit('sito','nuovo/da-github.txt','ciao da GitHub\n','modifica fatta su GitHub')
    edit('main.js','const due=2;\n');term('git commit -m "locale"','Commit ');term('git push','premi Pull')
    ok('push non sovrascrive il lavoro altrui','modifica fatta su GitHub' in git('sito','log','--format=%s','main'))
    term('git pull','Pull: unito');s=S();ok('pull e merge',s['files']['nuovo/da-github.txt']=='ciao da GitHub\n' and s['files']['main.js']=='const due=2;\n')
    term('git push','Inviati 2 commit');ok('push dopo il pull',git('sito','show','main:main.js')=='const due=2;' and git('sito','show','main:nuovo/da-github.txt')=='ciao da GitHub')
    term('git pull','Pull: aggiornato');ok('pull senza novità',1)
    external_commit('sito','main.js','const da_github=3;\n','conflitto');edit('main.js','const mio=4;\n');term('git commit -m "mio"','Commit ');term('git pull','conflitti in main.js')
    ok('conflitto con segni','const mio=4;' in S()['files']['main.js'] and 'const da_github=3;' in S()['files']['main.js'])
    edit('main.js','const insieme=5;\n');term('git commit -m "risolto"','Commit ');term('git push','Inviati');ok('conflitto risolto e inviato',git('sito','show','main:main.js')=='const insieme=5;')
    term('git branch prova/idea','Ora sei');edit('main.js','const idea=6;\n');term('git commit -m "idea"','Commit ');term('git push','Inviati 1 commit')
    ok('branch inviato',git('sito','show','prova/idea:main.js')=='const idea=6;' and git('sito','show','main:main.js')=='const insieme=5;')
    ok('repository integro',git('sito','fsck','--full',check=False).returncode==0)
    stored=g.evaluate("JSON.stringify({...localStorage})");ok('token mai salvato in chiaro',TOKEN not in stored)
    term('git remote','https://github.com/prova/sito')
    g.click('#views >> text=Git');g.screenshot(path='/tmp/github.png')
    ok('pannello non tagliato',g.evaluate("(()=>{const a=document.querySelector('aside');return a.scrollWidth<=a.clientWidth})()"))
    # token ricordato cifrato
    btn('Esci da GitHub').click();g.click('dialog button:has-text("Conferma")');btn('Collega GitHub').click()
    g.fill('dialog input[aria-label="Token di GitHub"]',TOKEN);g.fill('dialog input[type=password] >> nth=1','parola-lunga-123');g.click('dialog button:has-text("Collega")');btn('Esci da GitHub').wait_for()
    ok('cifrato su disco',TOKEN not in g.evaluate("JSON.stringify({...localStorage})") and g.evaluate("!!localStorage['lime-vault']"))
    g.evaluate("sessionStorage.clear()");g.reload();g.wait_for_selector('#ed.mon .monaco-editor');g.click('#views >> text=Git');btn('Sblocca token salvato').click()
    g.fill('dialog input[aria-label=Passphrase]','parola-lunga-123');g.click('dialog button:has-text("Sblocca")');btn('Push').wait_for();ok('sblocco dopo riavvio',1)
    E=[x for x in E if x!='Canceled'];ok('nessun errore',not E or print(E))
    b.close()
finally:
    srv.kill();shutil.rmtree(ROOT,ignore_errors=True)
