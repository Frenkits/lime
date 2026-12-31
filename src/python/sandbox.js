// Python gira in un Worker dentro un riquadro isolato: niente dati di LIME e niente internet.
// Questa regola vale per il riquadro e per il Worker che crea: nessun indirizzo esterno è raggiungibile.
import {TRACER} from './tracer.js';
const CSP="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src blob:";
// ---- Il programma del Worker (JavaScript) ----
function workerMain(RUNNER){
let py,asking=null,sent=0,since=0;
const post=self.postMessage.bind(self);
// Un ciclo che scrive non deve sommergere LIME: al massimo 200 righe al secondo.
const emit=(e,m)=>{const t=Date.now();if(t-since>1000){since=t;sent=0}if(++sent<=200)post({t:'out',e,m:String(m).slice(0,5000)});else if(sent===201)post({t:'out',e:0,m:'… troppi messaggi: ne mostro solo una parte.'})};
const ask=prompt=>new Promise(ok=>{asking=ok;post({t:'ask',m:String(prompt).slice(0,2000)})});
const pause=s=>new Promise(ok=>{asking=ok;post({t:'paused',s:String(s)})});
async function boot(F){
const url=n=>URL.createObjectURL(new Blob([F[n]],{type:n.endsWith('js')?'text/javascript':'application/octet-stream'}));
// I file di Python arrivano da LIME: dalla rete non si prende niente.
self.fetch=u=>{const n=String(u).split('/').pop();return F[n]?Promise.resolve(new Response(F[n],{headers:{'Content-Type':n.endsWith('wasm')?'application/wasm':'application/octet-stream'}})):Promise.reject(new TypeError('internet è bloccato per il codice Python'))};
self.importScripts=undefined;
const asm=await import(url('pyodide.asm.mjs')),{loadPyodide}=await import(url('pyodide.mjs'));
py=await loadPyodide({indexURL:'http://lime.invalid/py/',createPyodideModule:asm.default});
py.registerJsModule('_lime',{emit,ask,pause});
py.runPython(RUNNER)}
self.onmessage=async({data:m})=>{try{
if(m.t==='boot'){await boot(m.files);post({t:'ready'})}
else if(m.t==='answer'){const ok=asking;asking=null;ok?.(m.v)}
else if(m.t==='check'){const f=py.globals.get('lime_check'),r=f(m.code,m.name);f.destroy();post({t:'checked',id:m.id,r:JSON.parse(r)})}
else if(m.t==='run'){const root='/project';
for(const[n,t]of Object.entries(m.files)){const parts=n.split('/');let dir=root;py.FS.mkdirTree(dir);for(const p of parts.slice(0,-1))py.FS.mkdirTree(dir+='/'+p);try{py.FS.writeFile(root+'/'+n,t)}catch{}}
py.globals.set('lime_args',py.toPy([m.main,Object.keys(m.files),m.interactive,m.debug||'']));
post({t:'done',...JSON.parse(await py.runPythonAsync('lime_run(*lime_args)'))})}
}catch(e){post({t:'crash',m:String(e&&e.message||e).slice(-2000)})}}}
// ---- La preparazione in Python ----
const RUNNER=String.raw`
import sys, os, io, json, builtins, traceback, runpy, hashlib
import _lime
from pyodide.ffi import run_sync, can_run_sync

ROOT = '/project'

class _Out(io.TextIOBase):
    def __init__(self, err):
        self.err, self.buf = err, ''
    def writable(self):
        return True
    def write(self, s):
        self.buf += str(s)
        *lines, self.buf = self.buf.split('\n')
        for line in lines:
            _lime.emit(self.err, line)
        if len(self.buf) > 5000:
            self.flush()
        return len(s)
    def flush(self):
        if self.buf:
            _lime.emit(self.err, self.buf)
            self.buf = ''

_interactive = False

def _ask(prompt=''):
    if not _interactive:
        raise RuntimeError('input() non è disponibile nelle prove automatiche: premi Esegui.')
    if not can_run_sync():
        raise RuntimeError('input() non funziona in questo browser: usa Chrome o Edge aggiornati.')
    sys.stdout.flush()
    answer = run_sync(_lime.ask(str(prompt)))
    if answer is None:
        raise KeyboardInterrupt
    _lime.emit(0, str(prompt) + answer)
    return answer

class _In(io.TextIOBase):
    def readable(self):
        return True
    def readline(self, *a):
        return _ask('') + '\n'
    def read(self, *a):
        raise RuntimeError('In LIME si legge con input(), una riga alla volta.')

builtins.input = _ask

def lime_check(code, name):
    try:
        compile(code, name, 'exec', dont_inherit=True)
    except SyntaxError as e:
        return json.dumps({'line': e.lineno or 1, 'column': e.offset or 1, 'message': type(e).__name__ + ': ' + str(e.msg)})
    except (ValueError, OverflowError, RecursionError, MemoryError) as e:
        return json.dumps({'line': 1, 'column': 1, 'message': type(e).__name__ + ': ' + str(e)})
    return 'null'

def _hint(e):
    name = type(e).__name__
    if isinstance(e, ModuleNotFoundError):
        top = (e.name or '').split('.')[0]
        if top == 'tkinter' or top == 'turtle':
            return 'Le finestre grafiche (tkinter, turtle) non funzionano in LIME.'
        if top in ('flask', 'django', 'fastapi'):
            return 'I server web non funzionano in LIME.'
        return 'Il modulo "%s" non c\'è: LIME non installa librerie (pip) e ha solo quelle di base.' % (e.name or '')
    if name in ('URLError', 'ConnectionError', 'gaierror') or 'internet è bloccato' in str(e) or (isinstance(e, OSError) and e.errno in (23, 50, 101, 111, 113)):
        return 'Internet è bloccato per il codice Python in LIME.'
    if "can't start new thread" in str(e):
        return 'I thread non funzionano nel browser.'
    return ''

def _report(e):
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename.startswith(ROOT + '/')]
    message = type(e).__name__ + ': ' + str(e.msg if isinstance(e, SyntaxError) else e)
    where = None
    if isinstance(e, SyntaxError) and str(e.filename).startswith(ROOT + '/'):
        where = (e.filename, e.lineno or 1)
    elif frames:
        where = (frames[-1].filename, frames[-1].lineno)
    if frames:
        _lime.emit(1, 'Traceback:')
        for f in frames[-20:]:
            _lime.emit(1, '  %s, riga %s, in %s' % (f.filename[len(ROOT) + 1:], f.lineno, f.name))
    _lime.emit(1, message)
    hint = _hint(e)
    if hint:
        _lime.emit(1, hint)
    return {'file': where[0][len(ROOT) + 1:] if where else None, 'line': where[1] if where else 0, 'message': message + (' (' + hint + ')' if hint else '')}

def _snapshot():
    found = {}
    for folder, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d != '__pycache__']
        for f in files:
            path = os.path.join(folder, f)
            try:
                with open(path, 'rb') as h:
                    found[path[len(ROOT) + 1:]] = hashlib.md5(h.read()).hexdigest()
            except OSError:
                pass
    return found

async def lime_run(main, names, interactive, debug=''):
    global _interactive
    _interactive = interactive
    sys.stdout, sys.stderr, sys.stdin = _Out(0), _Out(1), _In()
    path = ROOT + '/' + main
    folder = os.path.dirname(path)
    os.chdir(folder)
    sys.path[0:0] = [folder] + ([ROOT] if folder != ROOT else [])
    sys.argv = [main]
    before, errors = _snapshot(), []
    debugger = _Debug(json.loads(debug)) if debug else None
    if debugger and not can_run_sync():
        _lime.emit(1, 'Il debugger non funziona in questo browser: usa Chrome o Edge aggiornati. Eseguo senza fermarmi.')
        debugger = None
    try:
        if debugger:
            sys.settrace(debugger.call)
        try:
            runpy.run_path(path, run_name='__main__')
        finally:
            sys.settrace(None)
    except SystemExit as e:
        if e.code not in (None, 0):
            _lime.emit(1, 'Uscita con codice ' + str(e.code))
    except KeyboardInterrupt:
        _lime.emit(0, 'Programma interrotto.')
    except BaseException as e:
        errors.append(_report(e))
        if debugger and debugger.uncaught and not isinstance(e, SyntaxError):
            debugger.post(e, errors[-1]['message'])
    sys.stdout.flush()
    sys.stderr.flush()
    after = _snapshot()
    used = sorted({m.__file__[len(ROOT) + 1:] for m in list(sys.modules.values()) if str(getattr(m, '__file__', '') or '').startswith(ROOT + '/')} | {main})
    wrote = sorted(n for n, h in after.items() if before.get(n) != h)
    return json.dumps({'errors': errors, 'used': used, 'wrote': wrote[:20]})
`;
// lime_run è asincrona solo per poter aspettare input() a metà programma.
const page=()=>'<meta http-equiv="Content-Security-Policy" content="'+CSP+'"><script>const w=new Worker(URL.createObjectURL(new Blob(['+JSON.stringify('('+workerMain+')('+JSON.stringify(RUNNER+TRACER)+')').replace(/</g,'\\u003c')+'],{type:"text/javascript"})));'+
'w.onmessage=m=>parent.postMessage({lime:3,m:m.data},"*");w.onerror=x=>{x.preventDefault();parent.postMessage({lime:3,m:{t:"crash",m:x.message||"Python non si avvia"}},"*")};onmessage=e=>{if(e.source===parent)w.postMessage(e.data)};parent.postMessage({lime:3,m:{t:"frame"}},"*")<\/script>';
export {page};
