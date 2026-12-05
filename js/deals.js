import {GROUPS,SOURCE,TTL,STORES,candidates,unitPrice,compare,historyStats,eligible} from './deals-core.js?v=030';
import {validateWeekly,preferPublished,snapshotURL,WEEKLY_TTL} from './weekly.js?v=021';
import {dealGrade} from './deal-ui-core.js?v=031';
const openDetails=new Set();
let publishedStatus='Recherche du fichier hebdomadaire…';
async function loadPublished(){
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  let data;
  try{const res=await fetch(snapshotURL(location.hostname),{signal:controller.signal,cache:'no-cache'});if(!res.ok)throw new Error('HTTP '+res.status);data=validateWeekly(await res.json());}finally{clearTimeout(timer);}
  for(const s of data.groups)if(preferPublished(cache.get(s.id),s))await persist(s);
  publishedStatus='Instantané hebdomadaire du '+new Date(data.generatedAt).toLocaleString('fr-CA')+' · '+data.groups.reduce((n,g)=>n+g.items.length,0)+' pistes.';
 }catch{publishedStatus='Fichier hebdomadaire indisponible : cache local et actualisation manuelle disponibles.';}
 renderCurrent?.();
}
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const add=(parent,...children)=>{parent.append(...children);return parent;};
const money=v=>v.toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
const unit=u=>u?money(u.value)+' / '+u.unit:'Prix unitaire non disponible';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let last=0,running=false,selected='viandes',showOld=true,initialized=false,db=null,notice='',renderCurrent=null;
const cache=new Map(),details=new Map();
async function request(params){
 await sleep(Math.max(0,650-(Date.now()-last)));last=Date.now();
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);
 try{const res=await fetch(SOURCE+'?'+new URLSearchParams(params),{signal:c.signal});if(!res.ok)throw new Error('HTTP '+res.status);const p=await res.json();if(p?.ok!==true||!p.data)throw new Error('Réponse API invalide');return p.data;}finally{clearTimeout(timer);}
}
let loadPromise;
export function getPlanningGroups(){return load().then(()=>[...cache.values()]);}
function load(){return loadPromise||(loadPromise=loadOnce());}
async function loadOnce(){
 if(initialized)return;initialized=true;
 try{
  db=await new Promise((resolve,reject)=>{const r=indexedDB.open(location.pathname.includes('/v04/')?'family-food-preview-v04-deals':'family-food-deals',1);const t=setTimeout(()=>reject(new Error('Cache inaccessible')),2500);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots',{keyPath:'id'});r.onsuccess=()=>{clearTimeout(t);resolve(r.result);};r.onerror=()=>{clearTimeout(t);reject(r.error);};});
  const rows=await new Promise((resolve,reject)=>{const r=db.transaction('snapshots').objectStore('snapshots').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  for(const s of rows)if(s.version===1&&GROUPS.some(g=>g.id===s.id)&&Array.isArray(s.items)&&!cache.has(s.id))cache.set(s.id,s);
 }catch{notice='Cache persistant inaccessible : les résultats restent disponibles durant cette session.';}
 renderCurrent?.();
 await loadPublished();
}
async function persist(s){
 cache.set(s.id,s);if(!db)return;
 try{await new Promise((resolve,reject)=>{const t=db.transaction('snapshots','readwrite');t.objectStore('snapshots').put(s);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}catch{notice='Résultats disponibles, mais sauvegarde locale impossible.';}
}
async function refreshGroup(g){
 const items=[],errors=[],previous=cache.get(g.id);let truncated=0;
 for(let i=0;i<g.queries.length;i++){
  const [label,q,wanted]=g.queries[i];notice=g.name+' — '+(i+1)+'/'+g.queries.length+' : '+label;renderCurrent?.();
  try{
   const data=await request({endpoint:'search',q,discounted:'true',limit:'100'});
   if(!Array.isArray(data.results))throw new Error('Résultats invalides');
   if(data.hasMore)truncated++;
   const c=candidates(data.results,q,wanted);
   if(c.selected){
    const p=c.selected;let comparison=null,comparisonError=false;
    try{const d=await request({endpoint:'product',id:p.id});if(d.id!==p.id)throw new Error('Identifiant différent');comparison=compare(d.prices,p);}catch{comparisonError=true;}
    let history=null;
    try{const d=await request({endpoint:'history',id:p.id,store:p.store,from:new Date(Date.now()-365*86400000).toISOString().slice(0,10),limit:'100'});history=historyStats(d.history,p,p.store);}catch{/* absence d'historique : indicateur neutre */}
    items.push({label,query:q,product:p,ranked:c.ranked,matched:c.matched,comparison,comparisonError,history});
   }
  }catch(e){
   errors.push(label+' : '+e.message);
   const old=previous?.items.find(v=>v.label===label);if(old)items.push({...old,stale:true});
  }
 }
 // Un échec partiel ne remplace pas silencieusement des données précédentes.
 const snapshot={version:1,id:g.id,origin:'manual',updatedAt:new Date().toISOString(),items,errors,truncated,queryCount:g.queries.length};
 await persist(snapshot);notice=g.name+' — '+items.length+' résultat(s) retenu(s).'+(errors.length?' '+errors.length+' requête(s) en erreur.':'');renderCurrent?.();
}
async function refresh(groups){
 if(running)return;running=true;renderCurrent?.();
 try{for(const g of groups)await refreshGroup(g);}finally{running=false;renderCurrent?.();}
}
const safeLink=(t,url)=>{try{const u=new URL(url);if(u.protocol!=='https:')return el('span',t);const a=el('a',t);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return el('span',t);}};
function btn(text,fn,disabled=false){const b=el('button',text);b.type='button';b.disabled=disabled;b.onclick=async()=>{try{await fn();}catch(e){notice=e.message;renderCurrent?.();}};return b;}
function download(){
 const snapshot={version:1,source:'épiceries.ca',exportedAt:new Date().toISOString(),groups:[...cache.values()]};
 const a=el('a'),url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));a.href=url;a.download='aubaines.local.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function dealsPanel({onAdd,isAdded=()=>false,onCart=()=>{}}){
 const panel=el('section');
 function render(){
  if(!panel.isConnected&&panel.childNodes.length)return;
  panel.replaceChildren(el('h2','Aubaines alimentaires'),el('p','38 requêtes ciblées · six familles · priorité aux aliments peu ou non transformés. Résultats indicatifs, filtrage heuristique.'));
  const groups=el('div','','row');
  for(const g of GROUPS){const b=btn(g.name,()=>{selected=g.id;render();});if(g.id===selected)b.setAttribute('aria-current','true');groups.append(b);}panel.append(groups);
  const g=GROUPS.find(v=>v.id===selected),s=cache.get(g.id);
  panel.append(add(el('div','','row'),btn('Actualiser cette famille',()=>refresh([g]),running),btn('Actualiser les 6 familles',()=>refresh(GROUPS),running),btn('Exporter les aubaines JSON',download,!cache.size)));
  panel.append(el('p',publishedStatus),el('small','À venir : cette API ne fournit pas les dates de validité des circulaires futures.'),add(el('p'),safeLink('Consulter les circulaires à venir','https://www.circulairesquebec.com/deals?period=preview')));
  if(notice)panel.append(add(el('p',notice),));
  panel.append(el('h3',g.name),el('small','Indice maison : 3/3 ≥ 20 % sous la médiane; 2/3 ≥ 10 %; 1/3 > 0 %; 0/3 sinon. Au moins cinq dates comparables. — : historique insuffisant ou relevé ancien.'));
  if(!s){panel.append(el('p','Aucun instantané. Actualiser cette famille pour interroger épiceries.ca.'));return;}
  const age=Date.now()-Date.parse(s.updatedAt);
  panel.append(el('small','Requêtes effectuées : '+new Date(s.updatedAt).toLocaleString('fr-CA')+(s.origin==='weekly'?' · Précalcul hebdomadaire.':' · Actualisation locale.')+(age>(s.origin==='weekly'?WEEKLY_TTL:TTL)?' · Cache ancien, actualiser.':'')+' · '+s.items.length+'/'+s.queryCount+' pistes. '+(s.truncated?s.truncated+' recherche(s) limitées à 100 résultats.':'')));
  if(s.errors.length)panel.append(el('p','Couverture partielle : '+s.errors.join(' ; ')));
  const admissible=s.items.filter(i=>eligible(i.product?.name,i.query));
  const fresh=i=>{const t=Date.parse(i.product.updated);return !i.stale&&Number.isFinite(t)&&t<=Date.now()&&Date.now()-t<=8*86400000;};
  const old=admissible.filter(i=>!fresh(i)),recent=admissible.filter(fresh);
  if(admissible.length<s.items.length)panel.append(el('p',(s.items.length-admissible.length)+' produit(s) écarté(s) par le filtre alimentaire renforcé.'));
  if(old.length){panel.append(el('p',old.length+' relevé(s) ancien(s) ou non daté(s). Ces prix ne sont pas des aubaines actuelles confirmées.'));panel.append(btn(showOld?'Masquer les relevés anciens':'Afficher les relevés anciens',()=>{showOld=!showOld;render();}));}
  if(!recent.length)panel.append(el('p','Aucun rabais récent confirmé pour cette famille. Vérifier la date des données de la source.'));
  for(const item of showOld?admissible:recent){
   const p=item.product,u=unitPrice(p),c=item.comparison,key=p.id+':'+p.updated,history=details.get(key)||(item.history?{stats:item.history}:null);
   const grade=dealGrade(history?.stats,fresh(item));
   const badge=el('span',grade.score===null?'—':grade.score+'/3','deal-grade '+grade.tone);badge.setAttribute('aria-label',grade.label);badge.title=grade.label;
   const title=el('div','','deal-heading');title.append(el('h3',p.name),badge);
   const a=add(el('article','','deal-card'),el('small',item.label),title,el('small',grade.label),el('p',STORES[p.store]+' · '+money(p.price)+(p.size?' · '+p.size:'')),el('p',unit(u),'deal-unit'));
   if(!fresh(item))a.append(el('small','Prix ancien non confirmé · '+(p.updated?.slice(0,10)||'date inconnue'),'old-price'));
   const detail=el('details','','deal-details');detail.open=openDetails.has(key);detail.ontoggle=()=>{if(detail.open)openDetails.add(key);else openDetails.delete(key);};
   detail.append(el('summary','Prix par magasin et historique'),el('small',(item.ranked?'Prix unitaire le plus bas parmi les résultats ciblés.':'Non classé : unité comparable absente.')+' '+item.matched+' résultat(s) admissible(s).'),el('p','Relevé : '+(p.updated||'inconnu')));
   if(c?.rows.length){
    detail.append(el('h4','Comparaison du même produit'));
    for(const r of c.rows)detail.append(el('p',STORES[r.store]+' : '+money(r.price)+(r.size?' · '+r.size:'')+' · '+unit(r.unit)+(r.discounted?' · Rabais':'')+' · '+(r.date?r.date.slice(0,10):'date inconnue')));
    if(c.maxiPercent!==null)detail.append(el('p','Écart vs Maxi : '+money(c.maxiDelta)+' / '+c.unit+' ('+c.maxiPercent.toFixed(1)+' %). Comparaison unitaire, pas une garantie de prix égalé.'));
    else detail.append(el('small','Écart vs Maxi non calculable : format/unité/date comparable ou prix Maxi manquant.'));
   }else detail.append(el('small','Comparaison par magasin indisponible.'));
   if(history)detail.append(el('p',history.error||(!history.stats?'Historique comparable insuffisant.':'Historique '+STORES[p.store]+' : médiane '+money(history.stats.median)+' / '+history.stats.unit+' · '+history.stats.percent.toFixed(1)+' % sous la médiane · '+history.stats.count+' relevés antérieurs.')));
   const already=isAdded(p);const addButton=btn(already?'✓ Dans la liste':'+ Ajouter à l’épicerie',async()=>{addButton.disabled=true;try{await onAdd(p);}catch(e){addButton.disabled=false;throw e;}},already);addButton.className=already?'added-btn':'primary';
   a.append(add(el('div','','row'),addButton,btn('Voir l’épicerie',onCart)));
   detail.append(add(el('div','','row'),btn('Analyser l’historique',async()=>{if(running)return;openDetails.add(key);running=true;render();try{const d=await request({endpoint:'history',id:p.id,store:p.store,from:new Date(Date.now()-365*86400000).toISOString().slice(0,10),limit:'100'});details.set(key,{stats:historyStats(d.history,p,p.store)});}catch(e){details.set(key,{error:'Historique inaccessible : '+e.message});}finally{running=false;renderCurrent?.();}},running),safeLink('Fiche épiceries.ca','https://epiceries.ca/view?i='+encodeURIComponent(p.id))));
   a.append(detail);panel.append(a);
  }
  panel.append(el('small','Source : épiceries.ca — relevés de six enseignes, non exhaustifs par succursale. Adonis, Tigre Géant et Costco non couverts.'));
 }
 renderCurrent=render;render();load();return panel;
}
