// Vero mentre la pagina si sta ricaricando o chiudendo. Scrivere in quel momento fa credere alla pagina
// nuova che LIME sia aperto in un'altra finestra.
let leaving=false,timer=0;
addEventListener('beforeunload',()=>{leaving=true;clearTimeout(timer);timer=setTimeout(()=>{leaving=false},3000)});
addEventListener('pagehide',()=>{clearTimeout(timer);leaving=true});addEventListener('pageshow',()=>{leaving=false});
const isLeaving=()=>leaving;
export {isLeaving};
