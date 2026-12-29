const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const el=(tag,text,fn,cls)=>{const e=document.createElement(tag);e.textContent=text;if(fn)e.onclick=fn;if(cls)e.className=cls;return e};
const row=(...c)=>{const d=el('div','',null,'row');d.append(...c);return d};
function modal(...c){const d=$('dlg');d.replaceChildren(...c);d.open||d.showModal()}
const close=()=>$('dlg').close();
function confirmBox(q,yes){modal(el('p',q),row(el('button','Annulla',close),el('button','Conferma',()=>{close();yes()},'p')))}

export {$,el,row,modal,close,confirmBox,esc};
