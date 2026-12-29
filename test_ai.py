import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8766','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
sse=lambda *o:''.join('data: '+json.dumps(x)+'\n\n' for x in o)
ans=lambda f:json.dumps({'note':'ok '+f,'files':[{'name':f,'content':'1'}]})
log=[];local={'models':[{'name':'qwen3:4b','size':2500000000}]};fail={'on':False}
def api(r):
    q=r.request;u=q.url
    if q.method=='OPTIONS':return r.fulfill(status=204,headers=H)
    body=q.post_data_json if q.post_data else None;log.append((u,q.headers,body))
    J=lambda d,s=200:r.fulfill(status=s,json=d,headers=H);S=lambda t:r.fulfill(body=t,headers=H)
    if '11434' in u:
        if u.endswith('/api/tags'):return J(local)
        if u.endswith('/api/show'):return J({'capabilities':['completion','tools'],'model_info':{'qwen3.context_length':40000}})
        if u.endswith('/api/pull'):local['models'].append({'name':body['model'],'size':1});return S('{"status":"pulling","total":10,"completed":5}\n{"status":"success"}\n')
        if u.endswith('/api/delete'):local['models']=[m for m in local['models'] if m['name']!=body['model']];return J({})
        return S(json.dumps({'message':{'content':ans('ollama.js')}})+'\n'+json.dumps({'done':True,'prompt_eval_count':11,'eval_count':7})+'\n')
    if 'anthropic' in u:
        if '/models' in u:return J({'data':[{'id':'claude-x'}]})
        return S(sse({'type':'message_start','message':{'usage':{'input_tokens':5}}},{'type':'content_block_delta','delta':{'type':'text_delta','text':ans('claude.js')}},{'type':'message_delta','delta':{'stop_reason':'end_turn'},'usage':{'output_tokens':3}}))
    if 'googleapis' in u and 'generativelanguage' in u:
        if 'stream' in u:return S(sse({'candidates':[{'content':{'parts':[{'text':ans('gemini.js')}]},'finishReason':'STOP'}],'usageMetadata':{'promptTokenCount':4,'candidatesTokenCount':2}}))
        return J({'models':[{'name':'models/gemini-x','supportedGenerationMethods':['generateContent'],'inputTokenLimit':1000}]})
    if 'openai.com' in u:
        if u.endswith('/models'):
            if q.headers.get('authorization')!='Bearer sk-buona':return J({'error':{'message':'Incorrect API key sk-cattiva'}},401)
            return J({'data':[{'id':'gpt-x'}]})
        if fail['on']:return J({'error':{'message':'sovraccarico sk-buona'}},500)
        return S(sse({'choices':[{'delta':{'content':ans('gpt'+str(len(log))+'.js')}}]},{'choices':[],'usage':{'prompt_tokens':9,'completion_tokens':4}})+'data: [DONE]\n\n')
    r.abort()
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(service_workers='block');g=c.new_page();E=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    for pat in ['https://api.anthropic.com/**','https://api.openai.com/**','https://generativelanguage.googleapis.com/**','http://localhost:11434/**','http://localhost:1234/**','http://localhost:8080/**']:c.route(pat,api)
    c.route('https://fonts.*/**',lambda r:r.abort())
    g.goto('http://localhost:8766/')
    st=lambda:json.loads(g.evaluate('localStorage.lime'))
    def add(t,key=None):
        g.click('#bai') if g.locator('#aiview').is_hidden() else None
        g.click('#aiview >> button:text-is("Provider")');g.select_option('[aria-label="Aggiungi provider"]',t)
        if key:g.fill('dialog input[type=password]',key)
        g.click('text=Salva e prova');g.wait_for_timeout(600)
    ok('nessun modello iniziale','Nessun modello' in g.inner_text('#model'))
    add('openai','sk-cattiva');t=g.inner_text('#aiview');ok('chiave errata segnalata e oscurata','401' in t and 'sk-cattiva' not in t)
    g.click('#aiview >> text=Gestisci');g.fill('dialog input[type=password]','sk-buona');g.click('text=Salva e prova');g.wait_for_timeout(600)
    add('anthropic','sk-ant');add('google','g-key')
    g.click('#aiview >> text=Rileva runtime') if False else None
    g.click('#aiview >> button:text-is("Modelli locali")');g.click('text=Rileva runtime');g.wait_for_timeout(1500)
    ok('rilevato solo ollama',[x['type'] for x in st()['ai']['providers']]==['openai','anthropic','google','ollama'])
    g.locator('.card:has(h3:text-is("qwen3:8b")) >> text=Scarica').click();g.click('text=Conferma');g.wait_for_timeout(1200);ok('download locale',any(m['id']=='qwen3:8b' for m in st()['ai']['providers'][3]['models']))
    g.locator('#aiview .row:has-text("qwen3:8b") >> text=Elimina').click();g.click('text=Conferma');g.wait_for_timeout(800);ok('eliminazione',not any(m['id']=='qwen3:8b' for m in st()['ai']['providers'][3]['models']))
    g.click('#aiview >> text=Apri editor')
    def ask(model):
        g.select_option('#model',model);g.keyboard.press('Control+k');g.keyboard.type('crea qualcosa di nuovo');g.keyboard.press('Enter');g.wait_for_timeout(700)
    for m,f in [('openai|gpt-x','gpt'),('anthropic|claude-x','claude.js'),('google|gemini-x','gemini.js'),('ollama|qwen3:4b','ollama.js')]:
        ask(m);ok('diff da '+m,f in g.inner_text('#out'));g.click('text=Applica modifiche');ok('applicato '+f,any(k.startswith(f.split('.')[0]) for k in st()['files']))
    u=st()['usage'];ok('token reali',[(x['input'],x['output']) for x in u]==[(9,4),(5,3),(4,2),(11,7)])
    dump=g.evaluate('JSON.stringify(localStorage)');ok('chiavi non in chiaro',not any(k in dump for k in ['sk-buona','sk-ant','g-key']))
    ok('chiavi solo al loro provider',all(('openai.com' in u) for u,h,_ in log if 'sk-buona' in json.dumps(h)))
    # routing e riserva
    g.click('#bai');g.click('#aiview >> button:text-is("Agenti e routing")');g.locator('text=Routing automatico').first.click();g.select_option('[aria-label="Generazione di codice"]','openai|gpt-x');g.select_option('[aria-label="Riserva"]','ollama|qwen3:4b');g.click('#aiview >> text=Apri editor')
    fail['on']=True;ask('anthropic|claude-x');t=g.inner_text('#out');ok('regola e riserva dichiarata','Passo al modello di riserva' in t and 'sk-buona' not in t);fail['on']=False
    # squadra
    g.click('#bai');g.select_option('[aria-label="Modello di Agente revisore"]','google|gemini-x');g.locator('label:has-text("Agente di codice")').click();g.locator('label:has-text("Agente revisore")').click();g.fill('[aria-label="Obiettivo per la squadra"]','migliora');n=len(log);g.click('text=Avvia squadra');g.wait_for_timeout(1200)
    calls=[x for x in log[n:] if x[2]];ok('squadra con due provider',len(calls)==2 and 'openai' in calls[0][0] and 'generativelanguage' in calls[1][0] and 'Risultati degli agenti precedenti' in json.dumps(calls[1][2]));g.click('text=Scarta')
    # limiti
    g.click('#bai');g.click('#aiview >> button:text-is("Consumi")');g.fill('[aria-label="Richieste al mese"]','1');g.press('[aria-label="Richieste al mese"]','Tab');g.wait_for_timeout(200);g.click('#aiview >> text=Apri editor')
    g.fill('#model' ,'') if False else None
    n=len(log);ask('openai|gpt-x');ok('limite blocca il cloud','limite mensile' in g.inner_text('#out') and not [x for x in log[n:] if 'openai.com' in x[0]])
    # cifratura
    g.click('#bai');g.click('#aiview >> button:text-is("Provider")');g.fill('[aria-label="Passphrase (min. 8 caratteri)"]','passphrase-lunga');g.click('text=Salva cifrate');g.wait_for_timeout(1500)
    v=g.evaluate("localStorage['lime-vault']");ok('vault cifrato',v and 'sk-' not in v)
    g.evaluate('sessionStorage.clear()');g.reload();g.wait_for_timeout(800);ok('dopo il riavvio i cloud non sono pronti','gpt-x' not in g.inner_text('#model') and 'qwen3' in g.inner_text('#model'))
    g.click('#bai');g.fill('[aria-label="Passphrase (min. 8 caratteri)"]','passphrase-lunga');g.click('button:text-is("Sblocca")');g.wait_for_timeout(2000);ok('sblocco','gpt-x' in g.inner_text('#model'))
    g.set_viewport_size({'width':390,'height':800});ok('mobile',g.evaluate('document.body.scrollWidth<=390'))
    g.set_viewport_size({'width':1280,'height':800});g.screenshot(path='/tmp/ai.png')
    ok('nessun errore pagina',not E)
    b.close()
finally: srv.kill()
