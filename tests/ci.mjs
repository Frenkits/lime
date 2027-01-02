// Le prove prima di creare l'app (GitHub). Chi fallisce ha una seconda possibilità, e viene detto.
import {execSync} from 'node:child_process';
import fs from 'node:fs';
const {scripts}=JSON.parse(fs.readFileSync('package.json','utf8'));
const steps=[...scripts.test.split(' && '),'python3 test_desktop.py','python3 test_local.py','python3 test_folder.py','python3 test_updates.py'];
const run=step=>{try{execSync(step,{stdio:'inherit',timeout:600000,env:{...process.env,LIME_APP_CI:'1'}});return true}catch{return false}};
const retried=[],failed=[];
for(const step of steps){console.log('\n=== '+step+' ===');if(run(step))continue;
console.log('\n=== fallita, la ripeto una volta: '+step+' ===');(run(step)?retried:failed).push(step);if(failed.length)break}
if(retried.length)console.log('\nPassate solo al secondo tentativo: '+retried.join(', '));
if(failed.length){console.log('\nPROVA FALLITA: '+failed[0]+'. Il programma non viene creato.');process.exit(1)}
console.log('\nTutte le prove passate.');
