import {searchParams,parseSearch} from './core.js?v=011';
const cache=new Map();let last=0;let busy=false;
export async function search(options){
 const key=searchParams(options).toString(),hit=cache.get(key);
 if(hit&&Date.now()-hit.at<300000)return hit.data;
 if(busy||Date.now()-last<500)throw new Error('Une recherche est déjà en cours. Réessayer.');
 busy=true;last=Date.now();const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
 try{
 const res=await fetch('https://epiceries.ca/api?'+key,{signal:controller.signal});
 if(!res.ok)throw new Error('API HTTP '+res.status);
 const data=parseSearch(await res.json());if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{at:Date.now(),data});return data;
 }catch(e){if(e.name==='AbortError')throw new Error('Délai de réponse dépassé');if(e instanceof TypeError)throw new Error('Connexion réseau ou CORS impossible');throw e;}finally{clearTimeout(timer);busy=false;}
}
