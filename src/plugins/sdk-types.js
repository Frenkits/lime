// Le funzioni dei plugin, per i suggerimenti dell'editor e per il file .d.ts da scaricare.
export const SDK_TYPES=`declare const lime:{command(nome:string,azione:()=>unknown):void;
files:{list():Promise<string[]>;read(nome:string):Promise<string>;write(nome:string,testo:string):Promise<boolean>};
editor:{active():Promise<{name:string,text:string}|null>};
ui:{log(messaggio:string):Promise<boolean>;notify(messaggio:string):Promise<boolean>;ask(domanda:string):Promise<string|null>};
ai:{ask(richiesta:string):Promise<string>};
storage:{get(chiave:string):Promise<any>;set(chiave:string,valore:any):Promise<boolean>}};`;
