import {S} from '../core/state.js';
import {$,esc} from '../ui/components.js';
// Per Python: commenti con #, stringhe anche su più righe e le sue parole chiave.
const PY=/(#.*)|((?:\b[rbfu]{1,2})?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|\b(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b|\b(\d+)\b|([&<>])/g;
function paint(){const v=$('code').value;
$('hl').innerHTML=v.replace(S.active.endsWith('.py')?PY:/(\/\/.*|<!--[\s\S]*?-->)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|class|new|import|export|from|async|await|try|catch|def)\b|\b(\d+)\b|([&<>])/g,(m,c,s,k,n)=>`<span class="${c?'c':s?'s':k?'k':n?'n':''}">${esc(m)}</span>`)+'\n';
$('ln').textContent=v.split('\n').map((_,i)=>i+1).join('\n');scroll()}
function scroll(){$('hl').scrollTop=$('ln').scrollTop=$('code').scrollTop;$('hl').scrollLeft=$('code').scrollLeft}

export {paint,scroll};
