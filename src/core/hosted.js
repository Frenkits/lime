// Dove gira LIME. "hosted": i file si possono caricare a richiesta (sito web, app installata o desktop),
// a differenza di un file aperto a mano. "desktop": l'app per computer.
const hosted=()=>/^(https?|app):$/.test(location.protocol);
const desktop=()=>window.limeDesktop||null;
export {hosted,desktop};
