import {S} from '../core/state.js';
import {$,esc} from '../ui/components.js';
function paint(){const v=$('code').value;
$('hl').innerHTML=v.replace(/(\/\/.*|<!--[\s\S]*?-->)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|class|new|import|export|from|async|await|try|catch|def)\b|\b(\d+)\b|([&<>])/g,(m,c,s,k,n)=>`<span class="${c?'c':s?'s':k?'k':n?'n':''}">${esc(m)}</span>`)+'\n';
$('ln').textContent=v.split('\n').map((_,i)=>i+1).join('\n');scroll()}
function scroll(){$('hl').scrollTop=$('ln').scrollTop=$('code').scrollTop;$('hl').scrollLeft=$('code').scrollLeft}

export {paint,scroll};
