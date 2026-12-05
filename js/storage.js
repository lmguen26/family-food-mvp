import {emptyState,validateState} from './core.js';
let db;
export async function open(){
 db=await new Promise((resolve,reject)=>{const r=indexedDB.open('family-food',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Fermer les autres onglets.'));});
 return new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('current');r.onsuccess=()=>{try{resolve(r.result===undefined?emptyState():validateState(r.result));}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});
}
export async function save(state){
 const value=validateState(state);return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('state').put(value,'current');});
}
