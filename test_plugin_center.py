# Plugin Center: le sei aree, catalogo, filtri, dettaglio, dipendenze, riavvio, impostazioni e rapporto senza segreti.
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8798','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def ok(n,v):
    print(n,bool(v));assert v,n
def plugin(name,body,perms=(),**more):
    return '/* lime-plugin '+json.dumps({'name':name,'permissions':list(perms),'commands':['Vai'],**more})+' */\n'+"lime.command('Vai', async () => {\n"+body+"\n});\n"
KEYS=['ghp_'+'a'*36,'sk-ant-'+'b'*30]
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800},accept_downloads=True);g=c.new_page();E=[];net=[]
    g.on('pageerror',lambda e:E.append(str(e)));g.on('console',lambda m:E.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
    c.route('https://fonts.*/**',lambda r:r.abort());g.on('request',lambda r:net.append(r.url))
    g.goto('http://localhost:8798/');g.wait_for_selector('#ed.mon .monaco-editor')
    S=lambda:g.evaluate("JSON.parse(localStorage.lime)")
    page=lambda:g.inner_text('#pcenter .pc-main')
    visible=lambda:g.locator('#pcenter:not([hidden])').count()==1
    press=lambda t:g.click('dialog button:has-text("'+t+'")')
    area=lambda t:g.click('#pcenter .pc-nav button:text-is("'+t+'")')
    card=lambda n:g.locator('#pcenter .pc-card',has=g.locator('b:text-is("'+n+'")'))
    open_=lambda:(g.click('#views >> text=Plugin'),g.click('#side button:has-text("Apri Plugin Center")'))
    open_();ok('si apre dalla scheda Plugin',visible())
    ok('sei aree',g.locator('#pcenter .pc-nav button').all_inner_texts()==['Esplora','Installati','Permessi','Attività','Developer Studio','Impostazioni'])
    ok('catalogo locale e dichiarato',g.locator('#pcenter .pc-card').count()==11 and 'non scarica niente' in page())
    del net[:]
    g.fill('#pcenter input[type=search]','todo');ok('ricerca',g.locator('#pcenter .pc-card').count()==1);g.fill('#pcenter input[type=search]','')
    g.select_option('#pcenter select[aria-label=Categoria]','Intelligenza artificiale');ok('filtro per categoria',g.locator('#pcenter .pc-card').count()==4);g.select_option('#pcenter select[aria-label=Categoria]','')
    card('Trova i TODO').locator('text=Scheda').click();t=page();ok('scheda del catalogo',all(x in t for x in ['LIME','1.0.0','Sviluppo','KB','nessuna','non disponibili','per cercare nei file']))
    g.click('#pcenter button:has-text("← Catalogo")')
    for name in ['Conta righe','Trova i TODO','Statistiche dei file','Indice delle funzioni','Documentazione con AI']:
        card(name).locator('button:text-is("Installa")').click();press('Installa plugin')
    ok('installati dal catalogo',len(S()['plugins'])==5 and card('Conta righe').locator('text=Installato ✓').is_disabled())
    # L'editor può caricare in ritardo i propri file (per esempio le icone): quelli di LIME non contano.
    outside=[u for u in net if not u.startswith(('http://localhost:8798/','data:','blob:'))]
    ok('il catalogo non va in internet',not outside or print(outside))
    ok('documentazione AI: la chiede ogni volta',S()['plugins']['p-documentazione-con-ai']['rules']['ai']=='ask')
    area('Installati');ok('stato',card('Conta righe').locator('.pc-badge').inner_text()=='Attivo')
    card('Conta righe').locator('text=Disattiva').click();g.select_option('#pcenter select[aria-label=Stato]','Disattivato');ok('filtro per stato',g.locator('#pcenter .pc-card').count()==1)
    g.select_option('#pcenter select[aria-label=Stato]','');card('Conta righe').locator('button:text-is("Attiva")').click()
    for name,expect in [('Trova i TODO','Nessun TODO'),('Statistiche dei file','righe,')]:
        open_() if not visible() else None;area('Installati');card(name).locator('button:has-text("▶")').click()
        g.wait_for_selector('#out >> text='+expect);ok(name+' funziona, e si torna al lavoro',not visible())
    open_();area('Installati');card('Indice delle funzioni').locator('button:has-text("▶")').click();g.wait_for_selector('#out >> text=INDICE.md')
    ok('indice proposto, non scritto','somma' in g.inner_text('#out') and 'INDICE.md' not in S()['files']);g.click('#out button:has-text("Scarta")')
    open_();area('Installati');card('Trova i TODO').locator('text=Dettagli').click();t=page();ok('dettaglio con prestazioni',all(x in t for x in ['Avvii','Lavoro medio','Dipendenze','Dimensione del codice','Attività recenti']))
    s=S()['plugins']['p-trova-i-todo']['stats'];ok('tempi misurati',s['runs']==1 and s['errors']==0 and s['last']>=0 and s['start']>0)

    # dipendenze, errori, riavvio
    def add(code):
        open_() if not visible() else None;area('Developer Studio');g.set_input_files('#pcenter input[aria-label="Importa un plugin"]',files=[{'name':'x.js','mimeType':'text/javascript','buffer':code.encode()}])
        g.wait_for_selector('dialog[open] >> text=Analisi di sicurezza')
        sure=g.locator('dialog label:has-text("voglio installarlo") input')
        if sure.count(): sure.check()
        press('Installa plugin')
    add(plugin('Figlio',"await lime.ui.log('figlio partito')",requires=['Base>=2.0.0']))
    area('Installati');ok('dipendenza mancante visibile',card('Figlio').locator('.pc-badge').inner_text()=='Mancano dipendenze')
    card('Figlio').locator('button:has-text("▶")').click();g.wait_for_selector('#out >> text=mancano i plugin richiesti');ok('non parte senza dipendenza','figlio partito' not in g.inner_text('#out'))
    add(plugin('Base',"1",version='1.0.0'));area('Installati');ok('versione troppo vecchia non basta',card('Figlio').locator('.pc-badge').inner_text()=='Mancano dipendenze')
    add(plugin('Base','',version='2.1.0').replace('Installa','') ) if False else None
    open_() if not visible() else None;area('Developer Studio');g.set_input_files('#pcenter input[aria-label="Importa un plugin"]',files=[{'name':'b.js','mimeType':'text/javascript','buffer':plugin('Base','',version='2.1.0').encode()}]);press('Aggiorna plugin')
    area('Installati');ok('con la versione giusta parte',card('Figlio').locator('.pc-badge').inner_text()=='Attivo')
    secret="throw new Error('rotto con "+KEYS[0]+" e "+KEYS[1]+"')"
    add(plugin('Rotto',secret));area('Installati');card('Rotto').locator('button:has-text("▶")').click();g.wait_for_selector('#out >> text=rotto con')
    open_();area('Installati');ok('stato con errori',card('Rotto').locator('.pc-badge').inner_text()=='Con errori')
    area('Attività');ok('problemi e tempi','Rotto: ultimo errore' in page() and 'Pronto in' in page())
    with g.expect_download() as d: g.click('#pcenter button:has-text("Esporta rapporto diagnostico")')
    report=open(d.value.path()).read();ok('rapporto senza chiavi, codice o dati',not any(k in report for k in KEYS) and 'lime.command' not in report and '"data"' not in report and '***' in report)
    add(plugin('Lungo',"await lime.ui.log('giro');await lime.ui.ask('aspetto')"))
    area('Installati');card('Lungo').locator('button:has-text("▶")').click();g.wait_for_selector('dialog[open] >> text=aspetto');press('Annulla');g.wait_for_function("!document.querySelector('iframe.plugin-box')")
    add(plugin('Lento',"while(true){}"));area('Installati');card('Lento').locator('button:has-text("▶")').click();g.wait_for_selector('iframe.plugin-box',state='attached')
    open_();area('Installati');ok('in esecuzione',card('Lento').locator('.pc-badge').inner_text()=='In esecuzione')
    card('Lento').locator('text=Riavvia').click();open_() if not visible() else None;area('Installati');ok('riavviato',card('Lento').locator('.pc-badge').inner_text()=='In esecuzione');card('Lento').locator('text=Ferma').click();ok('fermato',g.locator('iframe.plugin-box').count()==0)

    # permessi e impostazioni
    area('Permessi');ok('tabella dei permessi',g.locator('#pcenter .pc-table tr').count()==len(S()['plugins'])+1)
    g.locator('#pcenter .pc-table tr',has_text='Documentazione').locator('text=Revoca tutti').click();ok('revoca in un punto solo',set(S()['plugins']['p-documentazione-con-ai']['rules'].values())=={'deny'})
    area('Impostazioni');g.select_option('#pcenter select[aria-label="Di partenza: leggere i file del progetto"]','ask');g.select_option('#pcenter select[aria-label="Tempo massimo"]','10')
    add(plugin('Nuovo',"1",['files:read']));ok('scelta di partenza rispettata',S()['plugins']['p-nuovo']['rules']=={'files:read':'ask'})
    area('Impostazioni');g.click('#pcenter button:has-text("Svuota registro")');press('Conferma');ok('registro svuotato',all(not x.get('log') and 'stats' not in x for x in S()['plugins'].values()))
    area('Installati');card('Nuovo').locator('text=Rimuovi').click();press('Conferma');area('Impostazioni');g.click('#pcenter button:has-text("Elimina i dati dei plugin rimossi (1)")');press('Conferma');ok('dati rimasti eliminati',S()['pluginTrash']=={})
    g.keyboard.press('Escape');ok('Esc chiude',not visible())
    g.keyboard.press('Control+k');g.keyboard.type('plugin center');g.keyboard.press('Enter');ok('anche dalla palette',visible())
    for w,h in [(1280,800),(390,760)]:
        g.set_viewport_size({'width':w,'height':h})
        for a in ['Esplora','Installati','Permessi','Attività','Developer Studio','Impostazioni']:
            area(a);assert g.evaluate("(()=>{const m=document.querySelector('.pc-main');return m.scrollWidth<=m.clientWidth+1&&document.body.scrollWidth<=innerWidth})()"),(a,w)
    ok('niente esce dai bordi, anche stretto',1)
    E=[x for x in E if x!='Canceled' and 'rotto con' not in x];ok('nessun errore',not E or print(E))
    b.close()
finally: srv.kill()
