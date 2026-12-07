import {DAYS,STORES,EQUIPMENT,emptyState,validateState,listText,clone} from './core.js?v=011';
import {search} from './api.js?v=011';
import {dealsPanel} from './deals.js?v=041';
import {inCart,addOffer} from './deal-ui-core.js?v=031';
import {validateCatalog,proposeOptions,requirements,formatQty,mergeCart,scale,reviewedRequirements} from './planning.js?v=031';
import {validateImport,mergeImports,reviewRecipe,cookidooLink,normalized,recipeKey,safeCookidooUrl} from './cookidoo-import.js?v=0652';
import * as storage from './storage.js?v=0652';
import {makeCooklang,mergeCooklang,MAX_FILE,MAX_TOTAL} from './cooklang-inbox.js?v=0652';
const $=s=>document.querySelector(s), main=$('#main'), nav=$('#nav'), notice=$('#notice');
const sections=['Menu','Recettes','Sélection','Inventaire','Épicerie'];
let state=emptyState(),tab='Menu',recipes=[],ready=false,writing=false,loading=false;
let catalog=null,proposal=null,planningBusy=false,selectedMeals={},dealMode='selected',recipeFilter='',activeDay=(new Date().getDay()+6)%7;
let planGeneration=0,menuDraft=null,cookidooRecipes=[],cookidooBusy=false,cookidooFilter='',recipeSource='local';
let cooklangRecipes=[],cooklangBusy=false,cooklangFilter='',cooklangLoadFailed=false;
import {dateISO,shiftDate,sunday,validateCalendar,serializeCalendar,assign,toggleLock,choices,refKey,validRef} from './calendar-view.js?v=0652';
let calendarDays=new Map(),calendarStart=sunday(dateISO(new Date())),calendarSelected=dateISO(new Date()),calendarPool=new Map(),calendarBusy=false,calendarLoadFailed=false,calendarHorizon=30;
const weekKey=()=>{const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7);return localDate(d);};
function localDate(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function dateForDay(i){const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7+i);return localDate(d);}
let filters={q:'',discounted:true,store:'',offset:0}, results=null;
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const add=(parent,...children)=>{parent.append(...children);return parent;};
const msg=t=>notice.textContent=t;
const button=(text,action,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=async()=>{try{await action();}catch(e){msg(e.message||'Erreur inattendue.');}};return b;};
const input=(placeholder='',value='',type='text')=>{const n=el('input');n.type=type;n.placeholder=placeholder;n.value=value;n.maxLength=300;return n;};
const label=(t,n)=>add(el('label'),el('span',t),n);
const select=(options,value='')=>{const n=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;n.append(o);}n.value=value;return n;};
const section=t=>add(el('section'),el('h2',t));
const link=(t,url)=>{const a=el('a',t);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const submit=(form,t,action)=>{const b=el('button',t,'primary');b.type='submit';form.append(b);form.onsubmit=async e=>{e.preventDefault();try{await action();}catch(err){msg(err.message||'Erreur inattendue.');}};return form;};
const money=v=>v.toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
const uid=()=>globalThis.crypto?.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
async function change(fn){
 if(!ready)throw new Error('Stockage indisponible.');if(writing)throw new Error('Enregistrement en cours.');
 writing=true;try{const next=clone(state);fn(next);await storage.save(next);state=next;render();msg(storage.mode()==='memory'?'Session temporaire : exporter JSON avant de fermer.':'Enregistré sur cet appareil.');}finally{writing=false;}
}
const isAdded=p=>inCart(state.cart,p);
async function addProduct(p){if(isAdded(p)){msg('Produit déjà dans la liste.');return;}await change(st=>{st.cart=addOffer(st.cart,p,uid);});}
function navigate(t){tab=t;msg('');render();}
const icons={"Sélection":"M4 5h16v14H4z M8 12l3 3 5-6","Aubaines":"M3 3h8l10 10-8 8L3 11z M7 7h.01","Recettes":"M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z","Menu":"M3 5h18v16H3z M7 2v6 M17 2v6 M3 11h18","Épicerie":"M3 9h18l-2 12H5z M7 9l5-7 5 7","Inventaire":"M3 7l9-5 9 5v12l-9 3-9-3z M3 7l9 5 9-5 M12 12v10"};
function navIcon(t){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',icons[t]);svg.append(p);return svg;}
function render(){
 nav.replaceChildren();for(const t of sections){const b=button(t,()=>navigate(t));b.prepend(navIcon(t));if(t===tab)b.setAttribute('aria-current','page');nav.append(b);}
 main.replaceChildren();if(!ready){main.append(el('p','Chargement ou stockage local indisponible.'));return;}
 const views={Aubaines:combinedDeals,Recettes:recipeView,Menu:calendarView,'Menu historique':menuView,Sélection:selectionView,Épicerie:cartView,Inventaire:stockView,Paramètres:settings};
 if(storage.mode()==='memory')main.append(el('p','Mode temporaire : stockage inaccessible. Aucune ancienne donnée n’est effacée. Exporter la session avant de fermer.','panel'));main.append(views[tab]());const settingsButton=button('Paramètres et sauvegarde',()=>navigate('Paramètres'));settingsButton.className='quiet';main.append(settingsButton);
}
function combinedDeals(){
 const wrap=el('div');const modes=el('div','','row');for(const [id,title] of [['selected','Aubaines ciblées'],['search','Recherche libre']]){const b=button(title,()=>{dealMode=id;render();});b.setAttribute('aria-pressed',String(dealMode===id));modes.append(b);}wrap.append(modes,dealMode==='selected'?dealsPanel({onAdd:addProduct,isAdded,onCart:()=>navigate('Épicerie')}):deals());return wrap;
}
async function runSearch(offset=0){
 if(loading)return;loading=true;const opts={...filters,offset};filters=opts;results=null;render();msg('Recherche auprès d’épiceries.ca…');
 try{results=await search(opts);msg((results.results.length?'Résultats reçus. Prix indicatifs.':'Aucun résultat.')+(results.rejected?' '+results.rejected+' produit(s) ignoré(s) : données invalides.':''));}
 catch(e){msg('API indisponible ou réponse invalide : '+e.message+' — réessayer.');}
 finally{loading=false;if(tab==='Aubaines'&&dealMode==='search')render();}
}
function deals(){
 const s=section('Rabais et produits'),form=el('form'),q=input('Poulet, yogourt, riz…',filters.q,'search');
 const store=select([['','Tous les magasins'],...Object.entries(STORES)],filters.store);
 const check=input('','','checkbox');check.checked=filters.discounted;
 add(form,label('Produit',q),label('Magasin le moins cher',store),add(el('label','','inline'),check,el('span','Rabais seulement')));
 submit(form,loading?'Recherche…':'Rechercher',()=>{filters={q:q.value,store:store.value,discounted:check.checked,offset:0};return runSearch();});
 form.querySelector('button').disabled=loading;
 add(s,form,el('small','Le filtre ne représente pas tout l’assortiment du magasin. Prix indicatifs, à vérifier chez le détaillant.'));
 add(s,add(el('p'),link('Tester la recherche directement sur épiceries.ca','https://epiceries.ca/api?endpoint=search&'+new URLSearchParams({q:filters.q||'poulet',limit:'2',pretty:'1'}).toString())));
 if(results){
  for(const p of results.results){
   const a=add(el('article'),el('h3',p.name),el('p',STORES[p.store]+' · '+money(p.price)+(p.size?' · '+p.size:'')),el('small',p.unitPrice?.raw&&typeof p.unitPrice.raw==='string'?p.unitPrice.raw:'Prix unitaire non précisé'),el('p',p.updated?'Relevé : '+p.updated.slice(0,10):'Date de relevé inconnue'));
   const fav=state.favorites.some(x=>x.id===p.id);
   add(a,add(el('div','','row'),button(isAdded(p)?'✓ Dans la liste':'+ Ajouter à l’épicerie',()=>addProduct(p),isAdded(p)?'added-btn':'primary'),button('Voir l’épicerie',()=>navigate('Épicerie')),button(fav?'Retirer le favori':'Favori',()=>change(st=>{st.favorites=fav?st.favorites.filter(x=>x.id!==p.id):[...st.favorites,{id:p.id,name:p.name}];})),link('Fiche produit','https://epiceries.ca/view?i='+encodeURIComponent(p.id))));
   s.append(a);
  }
  const row=el('div','','row');if(filters.offset>0)row.append(button('Précédent',()=>runSearch(Math.max(0,filters.offset-30))));if(results.hasMore)row.append(button('Suivant',()=>runSearch(filters.offset+30)));s.append(row);
 }
 if(state.favorites.length){s.append(el('h3','Favoris'));for(const f of state.favorites)s.append(add(el('div','','row'),el('span',f.name,'grow'),link('Fiche','https://epiceries.ca/view?i='+encodeURIComponent(f.id)),button('Retirer',()=>change(st=>{st.favorites=st.favorites.filter(x=>x.id!==f.id);}))));}
 return s;
}
function foodArt(r){const image=el('img','','food-art');image.src='./art/'+(r&&['volaille','poisson','porc','boeuf','vegetal'].includes(r.protein)?r.protein:'vegetal')+'.svg';image.alt='';return image;}
function recipeView(){
 const tabs=el('div','','row');
 for(const [id,name] of [['local','Recettes maison'],['cookidoo','Cookidoo ('+cookidooRecipes.length+')'],['cooklang','Cooklang ('+cooklangRecipes.length+')']]){
  const b=button(name,()=>{recipeSource=id;render();});b.setAttribute('aria-pressed',String(recipeSource===id));tabs.append(b);
 }
 const body=recipeSource==='cookidoo'?cookidooView():recipeSource==='cooklang'?cooklangView():localRecipeView();
 return add(el('div'),tabs,body);
}
function downloadCooklang(r){
 const a=el('a'),url=URL.createObjectURL(new Blob([r.bytes],{type:'text/plain;charset=utf-8'}));a.href=url;a.download=r.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function cooklangView(){
 const s=section('Atelier Cooklang — recettes importées');s.append(el('p','Importer des fichiers .cook UTF-8. Les originaux restent sur cet appareil. L’aperçu des ingrédients et étapes est à vérifier ; il ne sert pas encore à calculer les achats.'));
 if(cooklangLoadFailed){s.append(el('p','Catalogue inaccessible. Réouvrir l’application avant tout import.'));return s;}
 if(storage.mode()!=='IndexedDB'){s.append(el('p','Stockage durable indisponible : import désactivé pour protéger les originaux.'));return s;}
 const f=input('','','file');f.accept='.cook,text/plain';f.multiple=true;
 s.append(label('Fichiers Cooklang',f),button('Importer les fichiers Cooklang',async()=>{
  if(cooklangBusy)return;const files=[...f.files];if(!files.length)throw Error('Choisir au moins un fichier .cook.');
  if(files.length>100||files.reduce((n,x)=>n+x.size,0)>MAX_TOTAL)throw Error('Lot trop volumineux (100 fichiers / 8 Mo).');
  cooklangBusy=true;try{const incoming=[],errors=[];for(const file of files){try{if(file.size>MAX_FILE)throw Error('Fichier trop volumineux.');incoming.push(await makeCooklang(file.name,new Uint8Array(await file.arrayBuffer())));}catch(e){errors.push(file.name+' : '+e.message);}}
   const result=mergeCooklang(cooklangRecipes,incoming);await storage.saveCooklang(result.rows);cooklangRecipes=result.rows;render();msg(result.added+' ajout(s) · '+result.duplicates+' doublon(s) · '+errors.length+' erreur(s). '+errors.join(' | '));
  }finally{cooklangBusy=false;}
 },'primary'));
 const filter=input('Filtrer Cooklang',cooklangFilter,'search');s.append(label('Filtrer Cooklang',filter));filter.oninput=()=>{cooklangFilter=filter.value;for(const a of s.querySelectorAll('[data-cooklang]'))a.hidden=!a.dataset.search.includes(normalized(cooklangFilter));};
 if(!cooklangRecipes.length)s.append(el('p','Aucune recette Cooklang importée.'));
 for(const r of cooklangRecipes){const p=r.preview,a=add(el('article'),el('h3',p.title),el('small',r.filename+' · À vérifier'));a.dataset.cooklang=r.id;a.dataset.search=normalized(p.title+' '+r.filename);a.hidden=!a.dataset.search.includes(normalized(cooklangFilter));
  a.append(el('p',p.ingredients.length+' ingrédient(s) · '+p.equipment.length+' équipement(s) · '+p.timers.length+' minuterie(s) · '+p.steps.length+' ligne(s) d’instruction'));
  const details=el('details');details.append(el('summary','Aperçu et avertissements'));
  for(const w of p.warnings)details.append(el('p',w));
  for(const [name,items] of [['Ingrédients',p.ingredients],['Équipements',p.equipment],['Minuteries',p.timers]]){details.append(el('h4',name));for(const x of items)details.append(el('p',(x.name||'Minuterie')+(x.raw?' · '+x.raw:'')+(x.optional?' · facultatif':'')+(x.reference?' · sous-recette':'')));}
  details.append(el('h4','Métadonnées'));for(const m of p.metadata)details.append(el('pre',m.format==='yaml'?m.text:m.key+': '+m.value));
  details.append(el('h4','Instructions'));for(const x of p.steps)details.append(el('p',(x.section?x.section+' — ':'')+x.text));
  const original=el('details');original.append(el('summary','Document original'),el('pre',r.source));
  a.append(selectionButton({source:'cooklang',id:r.id,title:p.title}),details,original,button('Exporter le fichier .cook',()=>downloadCooklang(r)),button('Retirer du catalogue',async()=>{if(cooklangBusy||!confirm('Retirer cet original du catalogue local ?'))return;cooklangBusy=true;try{const next=cooklangRecipes.filter(x=>x.id!==r.id);await storage.saveCooklang(next);cooklangRecipes=next;render();}finally{cooklangBusy=false;}}));s.append(a);
 }
 return s;
}
function nutritionDetails(r){
 const d=el('details');d.append(el('summary','Nutrition Cookidoo'));
 if(!r.nutrition?.groups){d.append(el('p','Données nutritionnelles non disponibles.'));return d;}
 d.append(el('p','Valeurs sources Cookidoo. Unités et base de référence originales; aucune conversion ni extrapolation par portion.'));
 function append(value,parent,key=''){
  if(Array.isArray(value)){for(const [i,v] of value.entries()){const group=el('div','','nutrition-group');group.append(el('small',(key?key+' · ':'')+(i+1)));append(v,group);parent.append(group);}}
  else if(value!==null&&typeof value==='object'){for(const [k,v] of Object.entries(value)){if(v!==null&&typeof v==='object'){const group=el('div','','nutrition-group');group.append(el('strong',k));append(v,group);parent.append(group);}else append(v,parent,k);}}
  else parent.append(el('p',(key?key+' : ':'')+(value===null?'Non renseigné':String(value))));
 }
 append(r.nutrition.groups,d);return d;
}
function cookidooView(){
 const s=section('Catalogue Cookidoo privé');s.append(el('p','Importer la sélection JSON (versions 1.0 à 1.4) depuis Cookidoo Bridge. Les recettes restent sur cet appareil. Les ingrédients reconnus sont des correspondances à confirmer, pas des quantités validées pour la commande.'));
 const f=input('','','file');f.accept='.json,application/json';s.append(label('Fichier Cookidoo',f),button('Importer la sélection Cookidoo',async()=>{
  if(cookidooBusy)return;const file=f.files[0];if(!file)throw Error('Choisir cookidoo-selection.json.');if(file.size>2000000)throw Error('Fichier trop volumineux.');
  cookidooBusy=true;try{const payload=validateImport(JSON.parse(await file.text())),next=mergeImports(cookidooRecipes,payload.recipes);await storage.saveCookidoo(next);cookidooRecipes=next;render();msg(payload.recipes.length+' recettes traitées · '+payload.failures+' échecs signalés par Bridge · '+next.length+' recettes locales · '+next.filter(r=>r.nutrition!==null&&r.nutrition!==undefined).length+' avec données nutritionnelles.');}finally{cookidooBusy=false;}
 },'primary'));
 const filter=input('Filtrer Cookidoo',cookidooFilter,'search');s.append(label('Filtrer Cookidoo',filter));
 filter.oninput=()=>{cookidooFilter=filter.value;for(const a of s.querySelectorAll('[data-cookidoo]'))a.hidden=!a.dataset.search.includes(normalized(cookidooFilter));};
 if(!cookidooRecipes.length)s.append(el('p','Aucune recette importée.'));
 for(const r of cookidooRecipes){
  const a=add(el('article'),el('h3',r.title),el('p',(r.yield_value??r.servings)!=null?'Rendement source : '+(r.yield_value??r.servings)+' (unité à confirmer)':'Rendement inconnu'));const photo=safeCookidooUrl(r.image,true);if(photo){const img=el('img','','cookidoo-photo');img.alt=r.title;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=photo;img.onerror=()=>img.remove();a.prepend(img);}a.append(el('small',r.kind==='created'?'Création personnelle':'Recette officielle'));const url=safeCookidooUrl(r.url)||(r.kind!=='created'?cookidooLink(r.id):null);if(url)a.append(link('Ouvrir dans Cookidoo',url));
  a.dataset.cookidoo=recipeKey(r);a.dataset.search=normalized(r.title);a.hidden=!a.dataset.search.includes(normalized(cookidooFilter));
  const rows=catalog?reviewRecipe(r,catalog):[],matched=rows.filter(i=>i.match.id).length,quantities=rows.filter(i=>i.match.status==='review').length;
  a.append(el('small',matched+'/'+r.ingredients.length+' ingrédients reconnus · '+quantities+' quantités compatibles à revoir'));
  const d=el('details');d.append(el('summary','Vérifier les ingrédients'));
  if(!rows.length)d.append(el('p','Aucun ingrédient exploitable. Consulter Cookidoo.'));
  for(const i of rows){const m=i.match;const row=el('div');row.append(el('strong',i.name),el('p',i.description||'Quantité non précisée'),el('small',m.status==='review'?m.name+' · '+formatQty(m.qty,m.unit)+(m.qty_max!=null?' à '+formatQty(m.qty_max,m.unit):'')+' — à confirmer':m.status==='unmatched'?'Correspondance inconnue':m.name+' — quantité ou unité à vérifier'));d.append(row);}
  if(r.unrecognized)d.append(el('p',r.unrecognized+' lignes sources non reconnues.'));
  a.append(selectionButton({source:'cookidoo',kind:r.kind||'official',id:r.id,title:r.title}),d,nutritionDetails(r),button('Retirer du catalogue',async()=>{if(cookidooBusy||!confirm('Retirer cette référence locale ? La recette Cookidoo reste intacte.'))return;cookidooBusy=true;try{const next=cookidooRecipes.filter(x=>recipeKey(x)!==recipeKey(r));await storage.saveCookidoo(next);cookidooRecipes=next;render();}finally{cookidooBusy=false;}}));s.append(a);
 }
 s.append(el('p','Les références peuvent être planifiées dans le nouveau calendrier. Les calculs d’épicerie restent limités à l’ancien menu maison.'));
 return s;
}
function localRecipeView(){
 const s=section('Recettes');s.append(el('p','Recettes Cooklang : exemples et adaptations originales. Réglages à adapter aux appareils; recettes non validées en cuisine.'));
 const q=input('Rechercher une recette',recipeFilter,'search');s.append(label('Rechercher une recette',q));q.oninput=()=>{recipeFilter=q.value;const term=recipeFilter.toLowerCase();for(const a of s.querySelectorAll('article'))a.hidden=!a.dataset.search.includes(term);};
 for(const r of recipes){
  const a=add(el('article','','recipe-card'),foodArt(catalog?.recipes.find(x=>x.id===r.id)),el('h3',r.name),el('p',r.equipment.join(' · ')+' · '+r.time));
  add(a,button('Afficher la recette',async()=>{const res=await fetch('./recipes/'+encodeURIComponent(r.file));if(!res.ok)throw new Error('Recette indisponible.');let pre=a.querySelector('pre');if(!pre){pre=el('pre');a.append(pre);}pre.textContent=await res.text();}));
  const structured=catalog?.recipes.find(x=>x.id===r.id);
  if(structured){const quantities=scale(structured,state.portions);a.append(el('small',state.portions+' portions · '+structured.cuisine));a.append(button('Ingrédients ajustés',()=>{let list=a.querySelector('ul');if(list){list.remove();return;}list=el('ul');for(const x of quantities){const i=catalog.ingredients.find(i=>i.id===x.id);list.append(el('li',i.name+' : '+formatQty(x.qty,i.unit)));}a.append(list);}));}
  a.append(selectionButton({source:'home',id:r.id,title:r.name}));
  a.dataset.search=(r.name+' '+r.equipment.join(' ')+' '+(structured?.cuisine||'')).toLowerCase();a.hidden=!a.dataset.search.includes(recipeFilter.toLowerCase());s.append(a);
 }
 return s;
}
function makeProposal(groups=[]){
 const p=proposeOptions(catalog,{menus:{},portions:state.portions,groups,stocks:state.stocks,count:7,maxMinutes:480});
 return {...p,portions:state.portions};
}
function readDraft(){
 try{const d=JSON.parse(localStorage.getItem('family-food-v05-draft')||'null');if(d?.week!==weekKey()||!d.choices||!d.options)return null;
 for(const day of DAYS){if(!Array.isArray(d.options[day])||d.options[day].length!==3||d.options[day].some(n=>!catalog.recipes.some(r=>r.name===n)))return null;
 if(d.choices[day]!==undefined&&typeof d.choices[day]!=='string')return null;}return d;
 }catch{return null;}
}
function saveDraft(){if(!menuDraft)return;try{localStorage.setItem('family-food-v05-draft',JSON.stringify(menuDraft));}catch{msg('Brouillon disponible pour cette session seulement.');}}
function initializeMenu(){
 if(!catalog||menuDraft)return;
 const existing=readDraft();if(existing){menuDraft=existing;return;}
 const p=makeProposal(),options={},choices={};
 for(const d of p.days){options[d.day]=d.options.map(o=>o.recipe.name);choices[d.day]=state.menus[d.day]||options[d.day][0];}
 menuDraft={week:weekKey(),options,choices,confirmed:false,edited:Object.keys(state.menus).length>0};
 saveDraft();
 ++planGeneration; // No automatic deals requests in the calendar-first experience.
}
function chooseMeal(day,name){menuDraft.choices[day]=name;menuDraft.edited=true;menuDraft.confirmed=false;++planGeneration;saveDraft();render();}
async function confirmMenu(){
 const menus={};for(const d of DAYS){const n=menuDraft.choices[d];if(n)menus[d]=n;}
 await change(st=>{st.menus=menus;});menuDraft.confirmed=true;menuDraft.edited=true;++planGeneration;saveDraft();render();
}
function supperText(){
 const today=DAYS[(new Date().getDay()+6)%7],name=menuDraft?.choices[today]||'';
 if(!name)return 'Aucun souper prévu aujourd’hui.';
 const r=catalog?.recipes.find(r=>r.name===name);
 return 'Ce soir : '+name+'. '+(r?r.minutes+' minutes, '+state.portions+' portions.':'')+(menuDraft.confirmed?'':' Menu proposé, non confirmé.');
}
function recipeDetails(name,s){
 const r=catalog.recipes.find(x=>x.name===name);if(!r)return;
 const details=el('details');details.append(el('summary','Voir la recette'),el('h3',name),el('small',state.portions+' portions'));
 const list=el('ul');for(const x of scale(r,state.portions)){const i=catalog.ingredients.find(i=>i.id===x.id);list.append(el('li',i.name+' : '+formatQty(x.qty,i.unit)));}details.append(list);
 const pre=el('pre');details.append(pre);let loaded=false;
 details.ontoggle=async()=>{if(!details.open||loaded)return;try{const res=await fetch('./recipes/'+encodeURIComponent(r.file));if(!res.ok)throw Error('Recette indisponible');pre.textContent=await res.text();loaded=true;}catch(e){pre.textContent=e.message;}};
 s.append(details);
}
function siriExport(){
 const data={version:1,week:menuDraft.week,confirmed:menuDraft.confirmed,meals:{}};
 for(const [i,d] of DAYS.entries()){const name=menuDraft.choices[d];if(!name)continue;const r=catalog.recipes.find(x=>x.name===name);data.meals[dateForDay(i)]={name,minutes:r?.minutes||null,portions:state.portions,recipe:r?new URL('./recipes/'+encodeURIComponent(r.file),location.href).href:null};}
 const a=el('a');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download='souper.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);msg('Enregistrer souper.json dans iCloud Drive / Shortcuts et remplacer le fichier précédent.');
}
function selectionButton(r){return button(calendarPool.has(refKey(r))?'Retirer de la sélection':'+ Sélectionner',async()=>{if(calendarBusy||calendarLoadFailed)return;const next=new Map(calendarPool),key=refKey(r);if(next.has(key))next.delete(key);else next.set(key,r);await persistCalendar(calendarDays,next);render();},'quiet');}
function availableRecipes(){return [...recipes.map(r=>({source:'home',id:r.id,title:r.name})),...cookidooRecipes.map(r=>({source:'cookidoo',kind:r.kind||'official',id:r.id,title:r.title})),...cooklangRecipes.map(r=>({source:'cooklang',id:r.id,title:r.preview.title}))];}
function resolveRef(r){return r.source==='home'?recipes.find(x=>x.id===r.id):r.source==='cookidoo'?cookidooRecipes.find(x=>x.id===r.id&&(x.kind||'official')===r.kind):cooklangRecipes.find(x=>x.id===r.id);}
function recipeImage(r){const source=resolveRef(r);if(r.source==='cookidoo'&&safeCookidooUrl(source?.image,true)){const img=el('img','','calendar-photo');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=safeCookidooUrl(source.image,true);img.onerror=()=>img.replaceWith(el('div','Cookidoo','calendar-placeholder'));return img;}if(r.source==='home'){const img=foodArt(catalog?.recipes.find(x=>x.id===r.id));img.className='calendar-photo';return img;}return el('div',r.source==='cooklang'?'Cooklang':'Cookidoo','calendar-placeholder');}
function sourceLabel(r){return r.source==='home'?'Maison':r.source==='cookidoo'?'Cookidoo':'Cooklang · à vérifier';}
async function persistCalendar(days,pool=calendarPool){if(calendarLoadFailed||calendarBusy||storage.mode()!=='IndexedDB')throw Error('Stockage calendrier indisponible');calendarBusy=true;try{await storage.saveCalendar({calendar:serializeCalendar(days),pool:[...pool.values()],horizon:calendarHorizon});calendarDays=days;calendarPool=pool;}finally{calendarBusy=false;}}
async function setCalendarRecipe(date,r){if(r&&!resolveRef(r))throw Error('Recette absente du catalogue');if(r&&calendarDays.get(date)?.recipe&&refKey(calendarDays.get(date).recipe)!==refKey(r)&&!confirm('Remplacer le repas local ? Aucun changement dans Cookidoo.'))return;await persistCalendar(assign(calendarDays,date,r,dateISO(new Date()),calendarHorizon));render();}
function selectionView(){
 const s=section('Sélection de recettes');s.append(el('p','Choisir les recettes à essayer ou à planifier. La sélection est indépendante du calendrier.'));
 if(!calendarPool.size)s.append(el('p','Aucune recette sélectionnée.'),button('Parcourir les recettes',()=>navigate('Recettes'),'primary'));
 for(const r of calendarPool.values()){const a=add(el('article','','selection-card'),recipeImage(r),el('h3',r.title),el('small',sourceLabel(r)));a.append(selectionButton(r),button('Planifier',()=>{navigate('Menu');}));s.append(a);}return s;
}
function calendarView(){
 const s=section('Calendrier des repas'),today=dateISO(new Date()),limit=shiftDate(today,calendarHorizon-1);
 if(calendarLoadFailed||storage.mode()!=='IndexedDB')return add(s,el('p','Calendrier durable indisponible. Les données existantes ne sont pas modifiées.'));
 const nav=el('div','','calendar-nav'),range=el('h3',new Date(calendarStart+'T12:00:00').toLocaleDateString('fr-CA',{day:'numeric',month:'short'})+' — '+new Date(shiftDate(calendarStart,6)+'T12:00:00').toLocaleDateString('fr-CA',{day:'numeric',month:'short',year:'numeric'}));
 const go=start=>{calendarStart=start;calendarSelected=start===sunday(today)?today:start;render();};
 const prev=button('←',()=>go(shiftDate(calendarStart,-7))),next=button('→',()=>go(shiftDate(calendarStart,7)));prev.setAttribute('aria-label','Semaine précédente');next.setAttribute('aria-label','Semaine suivante');prev.disabled=calendarStart<=sunday(today);next.disabled=shiftDate(calendarStart,7)>limit;
 nav.append(prev,range,next,button('Cette semaine',()=>go(sunday(today))));s.append(nav);
 const horizon=select([['30','30 jours'],['90','90 jours']],String(calendarHorizon));horizon.onchange=async()=>{const previous=calendarHorizon;calendarHorizon=Number(horizon.value);try{await persistCalendar(calendarDays);if(calendarStart>shiftDate(today,calendarHorizon-1)){calendarStart=sunday(today);calendarSelected=today;}render();}catch(e){calendarHorizon=previous;msg(e.message);render();}};s.append(label('Horizon de planification',horizon));
 const grid=el('div','','calendar-grid');grid.setAttribute('aria-label','Calendrier de sept jours');
 for(let i=0;i<7;i++){const date=shiftDate(calendarStart,i),row=calendarDays.get(date),r=row?.recipe,b=button('',()=>{calendarSelected=date;render();},'calendar-day');b.dataset.date=date;b.setAttribute('aria-pressed',String(calendarSelected===date));b.append(el('small',new Date(date+'T12:00:00').toLocaleDateString('fr-CA',{weekday:'short',day:'numeric'})));if(r){b.append(recipeImage(r),el('strong',r.title),el('small',sourceLabel(r)+(row.locked?' · Verrouillé':'')));}else b.append(el('div','+','calendar-empty'),el('small','Libre'));if(date===today)b.classList.add('is-today');if(date<today||date>limit)b.classList.add('out-of-range');grid.append(b);}s.append(grid);
 const row=calendarDays.get(calendarSelected),r=row?.recipe,editable=calendarSelected>=today&&calendarSelected<=limit;
 const panel=el('article','','calendar-editor');panel.append(el('h3',new Date(calendarSelected+'T12:00:00').toLocaleDateString('fr-CA',{weekday:'long',day:'numeric',month:'long'})));
 if(r){panel.append(el('p',r.title+' · '+sourceLabel(r)));if(!resolveRef(r))panel.append(el('p','Référence absente du catalogue.'));if(r.source==='cookidoo'){const source=resolveRef(r),url=safeCookidooUrl(source?.url)||(r.kind==='official'?cookidooLink(r.id):null);if(url)panel.append(link('Ouvrir dans Cookidoo',url));}if(editable){panel.append(button(row.locked?'Déverrouiller':'Verrouiller',async()=>{await persistCalendar(toggleLock(calendarDays,calendarSelected,today,calendarHorizon));render();}));if(!row.locked)panel.append(button('Retirer le repas',()=>setCalendarRecipe(calendarSelected,null),'quiet'));}}
 if(editable&&!row?.locked){const pool=availableRecipes(),selected=[...calendarPool.values()].filter(resolveRef),suggested=choices(selected.length?selected:pool,calendarDays,calendarSelected);panel.append(el('h4',selected.length?'Suggestions de la sélection':'Suggestions du catalogue'));for(const x of suggested){const b=button('',()=>setCalendarRecipe(calendarSelected,x),'meal-card');b.setAttribute('aria-pressed',String(!!r&&refKey(r)===refKey(x)));b.append(recipeImage(x),add(el('div','','meal-copy'),el('strong',x.title),el('small',sourceLabel(x))));panel.append(b);}
 const picker=select([['','Choisir une recette'],...pool.map(x=>[refKey(x),x.title+' · '+sourceLabel(x)])]);picker.setAttribute('aria-label','Choisir une recette du catalogue');picker.onchange=()=>{const x=pool.find(x=>refKey(x)===picker.value);if(x)setCalendarRecipe(calendarSelected,x).catch(e=>msg(e.message));};panel.append(picker,button('Parcourir les recettes',()=>navigate('Recettes'),'quiet'));}else if(!editable)panel.append(el('p','Consultation seulement, hors horizon actif.'));
 s.append(panel,el('p','Les affectations sont locales. Synchronisation et rapprochement Cookidoo : utiliser Bridge pour le moment.'));
 s.append(link('Ouvrir Cookidoo Bridge','http://127.0.0.1:8766/'));
 s.append(button('Ancien menu hebdomadaire et export Siri',()=>navigate('Menu historique'),'quiet'));
 return s;
}
function menuView(){
 const s=section('Menu de la semaine');if(!catalog)return add(s,el('p','Chargement du catalogue…'));
 initializeMenu();if(!menuDraft)return s;
 const today=(new Date().getDay()+6)%7;
 if(new URLSearchParams(location.search).has('souper')&&!window.supperOpened){window.supperOpened=true;activeDay=today;s.append(el('h3',supperText()));recipeDetails(menuDraft.choices[DAYS[today]],s);}
 const strip=el('div','','week-strip');for(const [i,d] of DAYS.entries()){const b=button(d.slice(0,3),()=>{activeDay=i;render();});b.setAttribute('aria-label',d);b.setAttribute('aria-pressed',String(activeDay===i));b.append(el('small',dateForDay(i).slice(-2)));strip.append(b);}s.append(strip);
 const day=DAYS[activeDay],name=menuDraft.choices[day],options=[...new Set([name,...(menuDraft.options[day]||[])].filter(Boolean))].slice(0,3);
 s.append(el('h3',day+(activeDay===today?' · Aujourd’hui':'')),el('small',menuDraft.confirmed?'Menu confirmé':'Menu proposé automatiquement'));
 if(!name)s.append(el('p','Aucun repas prévu.'));
 for(const [i,n] of options.entries()){const r=catalog.recipes.find(x=>x.name===n),chosen=n===name,b=button('',()=>chooseMeal(day,n),'meal-card');b.setAttribute('aria-pressed',String(chosen));b.append(foodArt(r),add(el('div','','meal-copy'),el('small',chosen?'Souper prévu':'Autre option'),el('strong',n),el('small',r?r.minutes+' min · '+r.equipment.join(' · '):'')),el('span',chosen?'✓':'+','meal-plus'));s.append(b);}
 recipeDetails(name,s);
 const custom=select([['','Choisir une autre recette'],...catalog.recipes.map(r=>[r.name,r.name])]);custom.setAttribute('aria-label','Autre recette');custom.onchange=()=>{if(custom.value)chooseMeal(day,custom.value);};s.append(custom,button('Pas de repas prévu',()=>chooseMeal(day,''),'quiet'));
 const portions=input('',String(state.portions),'number');portions.min='1';portions.max='30';portions.onchange=()=>change(st=>{st.portions=Number(portions.value);}).catch(e=>{msg(e.message);render();});s.append(label('Portions',portions));
 s.append(button(menuDraft.confirmed?'Menu confirmé':'Confirmer le menu',confirmMenu,'primary'));
 if(menuDraft.confirmed)s.append(button('Préparer la liste d’épicerie',async()=>{const req=requirements(catalog,state.menus,state.portions,state.stocks);if(!confirm('Remplacer les lignes de menu non cochées ? Les achats manuels restent.'))return;await change(st=>{st.cart=mergeCart(st.cart,req.rows.filter(r=>r.id!=='eau'));});navigate('Épicerie');},'primary'));
 s.append(button('Exporter le menu pour Siri',siriExport),button('Nouvelle semaine / autres suggestions',()=>{if(!confirm('Remplacer les suggestions et choix du menu ?'))return;const p=makeProposal();menuDraft={week:weekKey(),options:{},choices:{},confirmed:false,edited:true};for(const d of p.days){const names=d.options.map(x=>x.recipe.name);menuDraft.options[d.day]=names;menuDraft.choices[d.day]=names[0];}++planGeneration;saveDraft();render();},'quiet'));
 return s;
}
function cartView(){
 const s=section('Liste d’épicerie'),f=el('form'),name=input('Ex. Lait'),qty=input('Ex. 2 L','1');name.required=qty.required=true;add(f,label('Produit',name),label('Quantité / format',qty));submit(f,'Ajouter',()=>change(st=>st.cart.push({id:uid(),name:name.value.trim(),qty:qty.value.trim(),done:false})));const entry=el('details');entry.append(el('summary','+ Ajouter un produit'),f);s.append(entry,el('p',state.cart.filter(x=>!x.done).length+' articles à acheter','progress-copy'));
 for(const p of state.cart){const ck=input('','','checkbox');ck.checked=p.done;ck.onchange=()=>change(st=>{st.cart.find(x=>x.id===p.id).done=ck.checked;}).catch(e=>{ck.checked=p.done;msg(e.message);});
 const quantity=input('Quantité',p.qty);quantity.setAttribute('aria-label','Quantité '+p.name);
 s.append(add(el('article'),add(el('label','','inline'),ck,el('span',p.name)),add(el('div','','row'),quantity,button('Modifier',()=>change(st=>{st.cart.find(x=>x.id===p.id).qty=quantity.value.trim();})),button('Retirer',()=>change(st=>{st.cart=st.cart.filter(x=>x.id!==p.id);})))));}
 s.append(button('Retirer les achats cochés',async()=>{if(confirm('Retirer uniquement les achats cochés ?'))await change(st=>{st.cart=st.cart.filter(x=>!x.done);});}),el('h3','Commande en ligne'),el('p','Copier la liste puis commander chez le détaillant.'));
 s.append(button('Copier la liste non cochée',async()=>{await navigator.clipboard.writeText(listText(state.cart));msg('Liste copiée.');}));
 const delivery=select([['https://www.maxi.ca/','Maxi'],['https://www.superc.ca/','Super C'],['https://www.iga.net/','IGA'],['https://www.metro.ca/','Metro'],['https://www.walmart.ca/','Walmart'],['https://www.provigo.ca/','Provigo']],'https://www.maxi.ca/');
 s.append(label('Détaillant pour la commande',delivery),button('Ouvrir le site de commande',()=>{if(!state.cart.some(x=>!x.done))throw Error('La liste est vide.');window.location.assign(delivery.value);},'primary'));
 
 return s;
}
function stockView(){
 const s=section('Inventaire'),f=el('form'),name=input('Ex. Poulet'),qty=input('Ex. 900 g'),place=select(['Réfrigérateur','Congélateur','Garde-manger'].map(v=>[v,v]),'Congélateur');name.required=qty.required=true;add(f,label('Aliment',name),label('Quantité approximative',qty),label('Emplacement',place));submit(f,'Ajouter au stock',()=>change(st=>st.stocks.push({id:uid(),name:name.value.trim(),qty:qty.value.trim(),place:place.value})));const entry=el('details');entry.append(el('summary','+ Ajouter un aliment'),f);s.append(entry);
 for(const p of state.stocks){const quantity=input('Quantité',p.qty);quantity.setAttribute('aria-label','Stock '+p.name);s.append(add(el('article'),el('h3',p.name),el('small',p.place),quantity,add(el('div','','row'),button('Modifier',()=>change(st=>{st.stocks.find(x=>x.id===p.id).qty=quantity.value.trim();})),button('Retirer',()=>change(st=>{st.stocks=st.stocks.filter(x=>x.id!==p.id);})))));}
 return s;
}
function cookView(){
 const s=section('Équipements');s.append(el('p','Catalogue des quatre ressources. Aucun pilotage automatique.'));
 const desc=['Sauces, soupes et préparations','Riz, légumes et accompagnements','Rôtissage et finition','Cuisson longue et production en lots'];
 EQUIPMENT.forEach((e,i)=>s.append(add(el('article'),el('h3',e),el('p',desc[i]))));
 s.append(el('h3','Recettes planifiées'));for(const [day,name] of Object.entries(state.menus)){const r=recipes.find(x=>x.name===name);s.append(add(el('article'),el('h3',day+' · '+name),el('p',r?r.equipment.join(' · ')+' — '+r.time:'Équipement à préciser.')));}return s;
}
function settings(){
 const s=section('Paramètres et sauvegarde'),f=el('form'),n=input('',String(state.portions),'number');n.min='1';n.max='30';n.required=true;add(f,label('Portions familiales habituelles (indicatif)',n));submit(f,'Enregistrer',()=>change(st=>{st.portions=Number(n.value);}));s.append(f);
 const file=input('','','file');file.accept='.json,application/json';s.append(el('p','Stockage : '+storage.mode()+' · Version 0.6.5.2'));s.append(el('p','Exporter régulièrement : les données locales peuvent être effacées par le navigateur. Aucun transfert vers GitHub. La sauvegarde actuelle ne contient pas les catalogues Cookidoo et Cooklang ni le nouveau calendrier ; conserver les exports originaux.'));
 s.append(button('Exporter JSON',()=>{const a=el('a');const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.href=url;a.download='cuisine-familiale.local.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
 s.append(label('Importer une sauvegarde',file),button('Restaurer (remplace les données)',async()=>{const selected=file.files[0];if(!selected)throw new Error('Choisir un fichier JSON.');if(selected.size>2000000)throw new Error('Fichier trop volumineux.');const next=validateState(JSON.parse(await selected.text()));if(confirm('Remplacer toutes les données locales ?')){menuDraft=null;localStorage.removeItem('family-food-v05-draft');await change(st=>Object.assign(st,next));}}));
 s.append(button('Anciennes aubaines (optionnel)',()=>navigate('Aubaines'),'quiet'));
 return s;
}
(async()=>{
 window.cuisineStarted=true;render();
 try{state=await storage.open();}catch(e){storage.temporary();msg('Stockage inaccessible : '+e.message+' — mode temporaire.');}
 try{cookidooRecipes=await storage.loadCookidoo();if(!Array.isArray(cookidooRecipes))throw Error('Format local inattendu');}catch(e){cookidooRecipes=[];msg('Catalogue Cookidoo local inaccessible : '+e.message);}
 try{cooklangRecipes=await storage.loadCooklang();if(!Array.isArray(cooklangRecipes))throw Error('Format local inattendu');}catch(e){cooklangLoadFailed=true;msg('Catalogue Cooklang inaccessible : '+e.message);}
 try{const saved=await storage.loadCalendar();if(saved){calendarDays=validateCalendar(saved.calendar);if(!Array.isArray(saved.pool)||!saved.pool.every(validRef)||![30,90].includes(saved.horizon))throw Error('Sélection locale invalide');calendarPool=new Map(saved.pool.map(r=>[refKey(r),r]));calendarHorizon=saved.horizon;}}catch(e){calendarLoadFailed=true;msg('Calendrier local inaccessible : '+e.message);}
 ready=true;render();
 try{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),7000);try{const res=await fetch('./data/recipes.json',{signal:controller.signal});if(!res.ok)throw new Error('Catalogue HTTP '+res.status);recipes=await res.json();if(!Array.isArray(recipes))throw new Error('Catalogue invalide');const plan=await fetch('./data/planning.json',{signal:controller.signal});if(!plan.ok)throw Error('Catalogue de planification HTTP '+plan.status);catalog=validateCatalog(await plan.json());}finally{clearTimeout(timeout);}}catch(e){msg('Catalogue indisponible : '+e.message);}render();
 if(false&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>{console.warn('Cache hors ligne indisponible',e);});
})().catch(e=>{msg('Erreur de démarrage : '+e.message);});
