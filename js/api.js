import {searchParams,parseSearch} from './core.js';
const cache=new Map();let last=0;let busy=false;
export async function search(options){
 const key=searchParams(options).toString(), hit=cache.get(key);
 if(hit&&Date.now()-hit.at<300000)return hit.data;
 if(busy||Date.now()-last<500)throw new Error('Une recherche est déjà en cours. Réessayer.');
 busy=true;last=Date.now();
 try{
 const res=await fetch('https://epiceries.ca/api?'+key,{signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw new Error('API HTTP '+res.status);
 const data=parseSearch(await res.json());if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{at:Date.now(),data});return data;
 }finally{busy=false;}
}
