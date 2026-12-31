// Il debugger Python: gira nello stesso riquadro isolato del programma. Segue le righe con sys.settrace
// e, quando deve fermarsi, aspetta la risposta di LIME come fa input().
const TRACER=String.raw`
import reprlib, itertools, types

_repr = reprlib.Repr()
_repr.maxstring = _repr.maxother = 200
_repr.maxlist = _repr.maxtuple = _repr.maxset = _repr.maxfrozenset = _repr.maxdict = 20
_repr.maxlevel = 3

def _text(value):
    try:
        return _repr.repr(value)[:300]
    except BaseException as e:
        return '<non si può mostrare: %s>' % type(e).__name__

# Un valore e, se è un contenitore o un oggetto, i suoi pezzi (con un limite, per non bloccare LIME).
def _node(name, value, depth, budget):
    node = {'n': str(name)[:80], 't': type(value).__name__, 'v': _text(value)}
    budget[0] -= 1
    if depth >= 3 or budget[0] <= 0:
        return node
    try:
        pairs = None
        if isinstance(value, dict):
            pairs = ((_text(k), v) for k, v in dict.items(value))
        elif isinstance(value, (list, tuple, set, frozenset)):
            pairs = enumerate(value)
        elif not isinstance(value, (type, types.ModuleType, types.FunctionType, types.MethodType)):
            attrs = getattr(value, '__dict__', None)
            if isinstance(attrs, dict):
                pairs = attrs.items()
        if pairs is not None:
            kids = [_node(k, v, depth + 1, budget) for k, v in itertools.islice(pairs, 50) if budget[0] > 0]
            if kids:
                node['k'] = kids
    except BaseException:
        pass
    return node

_HIDE = (types.ModuleType, types.FunctionType, type)

def _vars(space, module, budget):
    found = []
    for name, value in list(space.items()):
        if name.startswith('__') or name.startswith('.') or (module and (isinstance(value, _HIDE) or sys.modules.get(name) is value)):
            continue
        found.append(_node(name, value, 0, budget))
        if len(found) >= 100:
            break
    return found

def _mine(frame):
    return frame.f_code.co_filename.startswith(ROOT + '/')

def _stack(frame):
    found = []
    while frame:
        if _mine(frame):
            found.append((frame, frame.f_lineno))
        frame = frame.f_back
    return found

def _depth(frame):
    n = 0
    while frame:
        n += _mine(frame)
        frame = frame.f_back
    return n

class _Debug:
    def __init__(self, cfg):
        self.apply(cfg)
        # Senza breakpoint ci si ferma alla prima riga.
        self.mode = 'continue' if any(self.bp.values()) else 'into'
        self.depth = 0
        self.last = None
        self.warned = False

    def apply(self, cfg):
        self.bp = {name: set(lines) for name, lines in cfg.get('bp', {}).items()}
        self.watch = [str(x) for x in cfg.get('watch', [])][:20]
        self.uncaught = bool(cfg.get('uncaught'))
        self.every = bool(cfg.get('all'))

    def call(self, frame, event, arg):
        return self.local if _mine(frame) else None

    def local(self, frame, event, arg):
        if event == 'line':
            why = None
            if frame.f_lineno in self.bp.get(frame.f_code.co_filename[len(ROOT) + 1:], ()):
                why = 'Breakpoint'
            elif self.mode == 'into' or (self.mode == 'over' and _depth(frame) <= self.depth) or (self.mode == 'out' and _depth(frame) < self.depth):
                why = 'Passo'
            if why:
                self.pause(_stack(frame), why)
        elif event == 'exception' and self.every:
            error = arg[1]
            if error is not self.last and not isinstance(error, (StopIteration, StopAsyncIteration, GeneratorExit, KeyboardInterrupt, SystemExit)):
                self.last = error
                self.pause(_stack(frame), 'Errore: %s: %s' % (type(error).__name__, _text(str(error))))
        return self.local

    def view(self, stack, index, why, after):
        frame = stack[index][0]
        module = frame.f_code.co_name == '<module>'
        budget = [600]
        watch = []
        for text in self.watch:
            try:
                watch.append(_node(text, eval(text, {**frame.f_globals, **frame.f_locals}), 0, budget))
            except BaseException as e:
                watch.append({'n': text, 'e': type(e).__name__ + ': ' + _text(str(e))})
        return {
            'why': why, 'i': index, 'after': after,
            'stack': [{'f': f.f_code.co_filename[len(ROOT) + 1:], 'line': line, 'name': f.f_code.co_name} for f, line in stack[:50]],
            'locals': _vars(frame.f_locals, module, budget),
            'globals': [] if module else _vars(frame.f_globals, True, budget),
            'watch': watch,
        }

    def pause(self, stack, why, after=False):
        if not stack:
            return
        if not can_run_sync():
            if not self.warned:
                self.warned = True
                _lime.emit(1, 'Debugger: qui non posso mettere in pausa, continuo.')
            return
        sys.stdout.flush()
        sys.stderr.flush()
        index = 0
        while True:
            command = json.loads(run_sync(_lime.pause(json.dumps(self.view(stack, index, why, after)))))
            if 'cfg' in command:
                self.apply(command['cfg'])
            do = command.get('do')
            if do == 'frame':
                index = min(max(0, int(command.get('i', 0))), len(stack[:50]) - 1)
            elif do != 'refresh':
                self.mode = do
                self.depth = len(stack)
                return

    # Dopo un errore non gestito il programma è finito, ma le variabili si possono ancora guardare.
    def post(self, error, message):
        found, tb = [], error.__traceback__
        while tb:
            if _mine(tb.tb_frame):
                found.append((tb.tb_frame, tb.tb_lineno))
            tb = tb.tb_next
        self.pause(found[::-1], 'Errore non gestito: ' + message, True)
`;
export {TRACER};
