import {parseSearch,searchParams} from './core.js?v=032';
import {GROUPS,SOURCE,STORES,candidates,compare,historyStats} from './deals-core.js?v=030';
export const WEEKLY_TTL=8*86400000;
export const PUBLISHED_URL='https://raw.githubusercontent.com/lmguen26/family-food-mvp/main/data/weekly-deals.json';
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const number=v=>typeof v==='number'&&Number.isFinite(v);
const validProduct=p=>p&&typeof p.id==='string'&&p.id&&typeof p.name==='string'&&p.name&&Object.hasOwn(STORES,p.store)&&number(p.price)&&p.price>=0&&p.discounted===true;
const validUnit=u=>u===null||(u&&number(u.value)&&u.value>=0&&['kg','L','unité'].includes(u.unit));
const validComparison=c=>c===null||(c&&Array.isArray(c.rows)&&c.rows.every(r=>r&&Object.hasOwn(STORES,r.store)&&number(r.price)&&r.price>=0&&validUnit(r.unit))&&(c.maxiPercent===null||number(c.maxiPercent))&&(c.maxiDelta===null||number(c.maxiDelta)));
const validHistory=h=>h===null||(h&&number(h.median)&&h.median>0&&number(h.min)&&h.min>=0&&number(h.percent)&&Number.isInteger(h.count)&&h.count>=5&&['kg','L','unité'].includes(h.unit));
export function validateWeekly(x){
 if(!x||x.version!==1||x.source!==SOURCE||!date(x.generatedAt)||!Array.isArray(x.groups)||x.groups.length!==GROUPS.length)throw new Error('Instantané hebdomadaire invalide');
 const seen=new Set();
 for(const s of x.groups){
  const g=GROUPS.find(g=>g.id===s?.id);
  if(!g||seen.has(s.id)||s.version!==1||s.origin!=='weekly'||s.updatedAt!==x.generatedAt||s.queryCount!==g.queries.length||!Array.isArray(s.items)||!Array.isArray(s.errors)||!s.errors.every(e=>typeof e==='string')||!Number.isInteger(s.truncated)||s.truncated<0||s.truncated>g.queries.length)throw new Error('Famille invalide');
  seen.add(s.id);const labels=new Set();
  for(const i of s.items){
   if(!i||!g.queries.some(([l,q])=>l===i.label&&q===i.query)||labels.has(i.label)||!validProduct(i.product)||typeof i.ranked!=='boolean'||!Number.isInteger(i.matched)||i.matched<1||!validComparison(i.comparison)||!validHistory(i.history))throw new Error('Aubaine invalide');
   labels.add(i.label);
  }
 }
 if(!x.groups.some(g=>g.items.length))throw new Error('Aucune aubaine exploitable');
 return x;
}
export function preferPublished(local,weekly){
 if(!local||!date(local.updatedAt))return true;
 return Date.parse(weekly.updatedAt)>Date.parse(local.updatedAt);
}
export function snapshotURL(host){
 return host==='lmguen26.github.io'?PUBLISHED_URL:'./data/weekly-deals.json';
}
function compact(p){return {id:p.id,name:p.name,brand:typeof p.brand==='string'?p.brand:'',size:typeof p.size==='string'?p.size:'',price:p.price,store:p.store,discounted:true,updated:typeof p.updated==='string'?p.updated:'',unitPrice:p.unitPrice?{value:p.unitPrice.value??null,unit:p.unitPrice.unit??'',raw:p.unitPrice.raw??''}:null};}
export async function buildWeekly(request,{now=new Date(),progress=()=>{}}={}){
 const generatedAt=now.toISOString(),groups=[];
 const from=new Date(now.getTime()-365*86400000).toISOString().slice(0,10);
 const products=new Map(),histories=new Map();
 for(const g of GROUPS){
  const s={version:1,id:g.id,origin:'weekly',updatedAt:generatedAt,items:[],errors:[],truncated:0,queryCount:g.queries.length};
  for(const [label,q,wanted] of g.queries){
   progress(g.id+' : '+label);
   // Aucune publication si une requête de recherche échoue : conserver le précédent fichier.
   const raw=await request(Object.fromEntries(searchParams({q,discounted:true,limit:100})));
   const data=parseSearch({ok:true,data:raw});
   if(!Array.isArray(data.results))throw new Error('Recherche invalide : '+label);
   if(data.hasMore)s.truncated++;
   const c=candidates(data.results,q,wanted);if(!c.selected)continue;
   const p=compact(c.selected);let comparison=null,history=null;
   try{
    if(!products.has(p.id))products.set(p.id,await request({endpoint:'product',id:p.id}));
    const d=products.get(p.id);if(d.id!==p.id||!Array.isArray(d.prices))throw new Error('Détail invalide');
    comparison=compare(d.prices,p);
   }catch(e){s.errors.push(label+' — comparaison : '+e.message);}
   try{
    const key=p.id+':'+p.store;if(!histories.has(key))histories.set(key,await request({endpoint:'history',id:p.id,store:p.store,from,limit:'100'}));
    const d=histories.get(key);if(!Array.isArray(d.history))throw new Error('Historique invalide');
    history=historyStats(d.history,p,p.store);
   }catch(e){s.errors.push(label+' — historique : '+e.message);}
   s.items.push({label,query:q,product:p,ranked:c.ranked,matched:c.matched,comparison,history});
  }
  groups.push(s);
 }
 return validateWeekly({version:1,source:SOURCE,generatedAt,groups});
}
