import {validBulk,validFrozen,packageText} from './bulk.js?v=032';
export const VERSION=1;
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const clone=x=>JSON.parse(JSON.stringify(x));
export const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
export const STORES={maxi:'Maxi',superc:'Super C',iga:'IGA',metro:'Metro',provigo:'Provigo',walmart:'Walmart'};
export const EQUIPMENT=['Thermomix 1','Thermomix 2','Four Ninja','Mijoteuse'];
export const emptyState=()=>({version:1,cart:[],stocks:[],favorites:[],menus:{},portions:4});
export function validateState(x){
 const keys=['version','cart','stocks','favorites','menus','portions'];
 const str=v=>typeof v==='string'&&v.trim().length>0&&v.length<=300;
 const unique=a=>new Set(a.map(v=>v.id)).size===a.length;
 const list=(a,f)=>Array.isArray(a)&&a.length<=2000&&a.every(f)&&unique(a);
 if(!x||typeof x!=='object'||Object.keys(x).length!==keys.length||!keys.every(k=>hasOwn(x,k))||x.version!==1||
 !list(x.cart,v=>v&&str(v.id)&&str(v.name)&&str(v.qty)&&typeof v.done==='boolean'&&Object.keys(v).every(k=>['id','name','qty','done','bulk'].includes(k))&&(!hasOwn(v,'bulk')||(validBulk(v.bulk)&&v.qty===packageText(v.bulk.packages))))||
 !list(x.stocks,v=>v&&str(v.id)&&str(v.name)&&str(v.qty)&&['Réfrigérateur','Congélateur','Garde-manger'].includes(v.place)&&Object.keys(v).every(k=>['id','name','qty','place','frozen'].includes(k))&&(!hasOwn(v,'frozen')||(v.place==='Congélateur'&&validFrozen(v.frozen))) )||
 !list(x.favorites,v=>v&&str(v.id)&&str(v.name)&&Object.keys(v).length===2)||
 !x.menus||Array.isArray(x.menus)||typeof x.menus!=='object'||!Object.entries(x.menus).every(([k,v])=>DAYS.includes(k)&&str(v))||
 !Number.isInteger(x.portions)||x.portions<1||x.portions>30)throw new Error('Fichier JSON invalide ou version incompatible.');
 return clone(x);
}
export function searchParams({q='',discounted=true,store='',offset=0,limit=30}={}){
 q=q.trim(); if(q&&q.length<2)throw new Error('Saisir au moins deux caractères.');
 if(store&&!hasOwn(STORES,store))throw new Error('Magasin inconnu.');
 if(!q&&!discounted&&!store)throw new Error('Choisir un filtre.');
 if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0)throw Error('Pagination invalide.');
 const p=new URLSearchParams({endpoint:'search',limit:String(limit),offset:String(offset)});
 if(q)p.set('q',q);if(discounted)p.set('discounted','true');if(store)p.set('store',store);return p;
}
export function parseSearch(payload){
 if(payload?.ok!==true||!Array.isArray(payload?.data?.results))throw new Error('Réponse API invalide.');
 const results=[];let rejected=0;
 for(const p of payload.data.results){
  if(!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!p.name||!hasOwn(STORES,p.store)||typeof p.price!=='number'||!Number.isFinite(p.price)||p.price<0){rejected++;continue;}
  results.push({id:p.id,name:p.name,brand:typeof p.brand==='string'?p.brand:'',store:p.store,price:p.price,size:typeof p.size==='string'?p.size:'',unitPrice:p.unitPrice,updated:typeof p.updated==='string'?p.updated:'',discounted:p.discounted===true});
 }
 if(rejected&&!results.length)throw new Error('Aucun produit exploitable dans la réponse API ('+rejected+' rejeté(s)).');
 return {results,rejected,hasMore:payload.data.hasMore===true};
}
export function listText(cart){return cart.filter(v=>!v.done).map(v=>v.qty+' — '+v.name).join('\n');}
