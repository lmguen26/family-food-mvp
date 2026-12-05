import {parseSearch} from '../js/core.js';
const res=await fetch('https://epiceries.ca/api?endpoint=search&q=poulet&limit=2',{headers:{Origin:'https://lmguen26.github.io'},signal:AbortSignal.timeout(15000)});
if(!res.ok)throw new Error('API HTTP '+res.status);
const cors=res.headers.get('access-control-allow-origin');
if(cors!=='*'&&cors!=='https://lmguen26.github.io')throw new Error('CORS absent ou inattendu');
const parsed=parseSearch(await res.json());
if(!parsed.results.length)throw new Error('Aucun résultat réel exploitable');
console.log('API réelle : '+parsed.results.length+' produit(s) valide(s), CORS '+cors);
