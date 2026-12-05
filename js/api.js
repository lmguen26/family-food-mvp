import {searchParams,parseSearch} from './core.js?v=032';
import {SOURCE} from './deals-core.js?v=030';
// Connecteur unique pour les recherches, les détails et l'historique.
const cache=new Map(),pending=new Map();let tail=Promise.resolve(),last=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function request(params,{force=false}={}){
 const p=new URLSearchParams(params);p.sort();const key=p.toString(),hit=cache.get(key);
 if(!force&&hit&&Date.now()-hit.at<300000)return Promise.resolve(hit.data);
 if(pending.has(key))return pending.get(key);
 const task=tail.catch(()=>{}).then(async()=>{
  await sleep(Math.max(0,1000-(Date.now()-last)));last=Date.now();
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);
  try{const res=await fetch(SOURCE+'?'+key,{signal:c.signal});if(!res.ok)throw Error('API HTTP '+res.status);const body=await res.json();if(body?.ok!==true||!body.data)throw Error('Réponse API invalide');if(cache.size>=150)cache.delete(cache.keys().next().value);cache.set(key,{at:Date.now(),data:body.data});return body.data;}
  catch(e){if(e.name==='AbortError')throw Error('Délai de réponse dépassé');if(e instanceof TypeError)throw Error('Connexion réseau ou CORS impossible');throw e;}finally{clearTimeout(timer);}
 });
 tail=task;pending.set(key,task);task.then(()=>pending.delete(key),()=>pending.delete(key));return task;
}
export async function search(options){const data=await request(searchParams(options));return parseSearch({ok:true,data});}
