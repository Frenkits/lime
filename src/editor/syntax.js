import {S} from '../core/state.js';
import {$,esc} from '../ui/components.js';
import {lines,current,toggle} from '../python/breakpoints.js';
import {on} from '../core/event-bus.js';
// Per Python: commenti con #, stringhe anche su più righe e le sue parole chiave.
const PY=/(#.*)|((?:\b[rbfu]{1,2})?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|\b(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b|\b(\d+)\b|([&<>])/g;
function paint(){const v=$('code').value;
$('hl').innerHTML=v.replace(S.active.endsWith('.py')?PY:/(\/\/.*|<!--[\s\S]*?-->)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|class|new|import|export|from|async|await|try|catch|def)\b|\b(\d+)\b|([&<>])/g,(m,c,s,k,n)=>`<span class="${c?'c':s?'s':k?'k':n?'n':''}">${esc(m)}</span>`)+'\n';
gutter(v);scroll()}
// Nell'editor semplice breakpoint (●) e riga in pausa (▶) si vedono accanto al numero.
function gutter(v){const py=S.active.endsWith('.py'),bp=py?lines(S.active):[],at=current.at?.file===S.active?current.at.line:0;
$('ln').textContent=v.split('\n').map((_,i)=>(at===i+1?'▶':bp.includes(i+1)?'●':'')+(i+1)).join('\n');$('ln').classList.toggle('py',py)}
on('debug:changed',()=>{gutter($('code').value);scroll()});
$('ln').onclick=e=>{if(!S.active.endsWith('.py'))return;const ln=$('ln'),s=getComputedStyle(ln),line=Math.floor((e.offsetY+ln.scrollTop-parseFloat(s.paddingTop))/parseFloat(s.lineHeight))+1;
if(line>0&&line<=$('code').value.split('\n').length)toggle(S.active,line)};
function scroll(){$('hl').scrollTop=$('ln').scrollTop=$('code').scrollTop;$('hl').scrollLeft=$('code').scrollLeft}

export {paint,scroll};
