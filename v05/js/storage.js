import {emptyState,validateState} from './core.js?v=011';
let db,backend='opening';
export const mode=()=>backend;
export function temporary(){backend='memory';}
function bounded(p,ms=3000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Délai de stockage dépassé')),ms);})]).finally(()=>clearTimeout(timer));}
export async function open(){
 try{
 db=await bounded(new Promise((resolve,reject)=>{const r=indexedDB.open(location.pathname.includes('/v05/')?'family-food-preview-v05':'family-food',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error('IndexedDB indisponible'));r.onblocked=()=>reject(new Error('Fermer les autres onglets.'));}));
 const state=await bounded(new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('current');r.onsuccess=()=>{try{resolve(r.result===undefined?emptyState():validateState(r.result));}catch(e){reject(e);}};r.onerror=()=>reject(r.error);}));
 backend='IndexedDB';return state;
 }catch(e){backend='memory';throw e;}
}
export async function save(state){
 const value=validateState(state);if(backend==='memory')return;
 if(backend!=='IndexedDB')throw new Error('Stockage non initialisé.');
 return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('state').put(value,'current');});
}

export async function loadCookidoo(){
 if(backend==='memory')return [];
 if(backend!=='IndexedDB')throw Error('Stockage non initialisé.');
 return bounded(new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('cookidoo-v1');r.onsuccess=()=>resolve(r.result===undefined?[]:r.result);r.onerror=()=>reject(r.error);}));
}
export async function saveCookidoo(rows){
 if(backend==='memory')return;
 if(backend!=='IndexedDB')throw Error('Stockage non initialisé.');
 return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('state').put(rows,'cookidoo-v1');});
}

export async function loadCooklang(){
 if(backend==='memory')return [];
 if(backend!=='IndexedDB')throw Error('Stockage non initialisé.');
 return bounded(new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('cooklang-v1');r.onsuccess=()=>resolve(r.result===undefined?[]:r.result);r.onerror=()=>reject(r.error);}));
}
export async function saveCooklang(rows){
 if(backend!=='IndexedDB')throw Error('Stockage durable indisponible.');
 return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('state').put(rows,'cooklang-v1');});
}

export async function loadCalendar(){
 if(backend==='memory')return null;
 if(backend!=='IndexedDB')throw Error('Stockage non initialisé.');
 return bounded(new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('calendar-v1');r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);}));
}
export async function saveCalendar(value){
 if(backend!=='IndexedDB')throw Error('Stockage durable indisponible.');
 return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('state').put(value,'calendar-v1');});
}
