import {DAYS,STORES,EQUIPMENT,emptyState,validateState,listText,clone} from './core.js?v=032';
import {addBulk,changePackages,receiveBulk} from './bulk.js?v=032';
import {unitPrice} from './deals-core.js?v=030';
import {search} from './api.js?v=032';
import {dealsPanel,getPlanningGroups} from './deals.js?v=032';
import {inCart,addOffer} from './deal-ui-core.js?v=031';
import {validateCatalog,proposeOptions,requirements,formatQty,mergeCart,scale,reviewedRequirements} from './planning.js?v=031';
import * as storage from './storage.js?v=032';
const $=s=>document.querySelector(s), main=$('#main'), nav=$('#nav'), notice=$('#notice');
const sections=['Accueil','Aubaines','Rabais','Recettes','Menus','Épicerie','Stocks','Cuisine','Paramètres'];
let state=emptyState(),tab='Accueil',recipes=[],ready=false,writing=false,loading=false;
let catalog=null,proposal=null,planningBusy=false,selectedMeals={},review={},reviewKey='',confirmedKey='';
let filters={q:'',discounted:true,store:'',offset:0,limit:30}, results=null;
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
async function buyBulk(p){
 const raw=prompt('Combien de paquets acheter ? (1 à 99)','3');if(raw===null)return;
 if(!/^\d+$/.test(raw.trim()))throw Error('Nombre de paquets invalide.');
 await change(st=>addBulk(st.cart,p,Number(raw),uid));
 msg('Lot enregistré dans la liste. Confirmer le poids réellement congelé à la réception.');
}
async function searchOffer(q){filters={q,discounted:true,store:'',offset:0,limit:100};navigate('Rabais');await runSearch();}
function navigate(t){tab=t;msg('');render();}
function render(){
 nav.replaceChildren();for(const t of sections){const b=button(t,()=>navigate(t));if(t===tab)b.setAttribute('aria-current','page');nav.append(b);}
 main.replaceChildren();if(!ready){main.append(el('p','Chargement ou stockage local indisponible.'));return;}
 const views={Accueil:home,Aubaines:()=>dealsPanel({onAdd:addProduct,isAdded,onCart:()=>navigate('Épicerie'),onBulk:buyBulk,onSearch:searchOffer}),Rabais:deals,Recettes:recipeView,Menus:menuView,Épicerie:cartView,Stocks:stockView,Cuisine:cookView,Paramètres:settings};
 if(storage.mode()==='memory')main.append(el('p','Mode temporaire : stockage inaccessible. Aucune ancienne donnée n’est effacée. Exporter la session avant de fermer.','panel'));main.append(views[tab]());
}
function home(){
 const s=section('Cette semaine'),tiles=el('div','','tiles');
 for(const [n,v] of [['Repas planifiés',Object.keys(state.menus).length+'/7'],['À acheter',state.cart.filter(x=>!x.done).length],['Stocks suivis',state.stocks.length],['Favoris',state.favorites.length]])tiles.append(add(el('div','','panel'),el('small',n),el('div',String(v),'metric')));
 return add(s,tiles,el('p','Commencez par les rabais ou choisissez une recette.'),add(el('div','','row'),button('Voir les aubaines',()=>navigate('Aubaines'),'primary'),button('Planifier les repas',()=>navigate('Menus'))));
}
async function runSearch(offset=0){
 if(loading)return;loading=true;const opts={...filters,offset};filters=opts;results=null;render();msg('Recherche auprès d’épiceries.ca…');
 try{results=await search(opts);msg((results.results.length?'Résultats reçus. Prix indicatifs.':'Aucun résultat.')+(results.rejected?' '+results.rejected+' produit(s) ignoré(s) : données invalides.':''));}
 catch(e){msg('API indisponible ou réponse invalide : '+e.message+' — réessayer.');}
 finally{loading=false;if(tab==='Rabais')render();}
}
function deals(){
 const s=section('Rabais et produits'),form=el('form'),q=input('Poulet, yogourt, riz…',filters.q,'search');
 const store=select([['','Tous les magasins'],...Object.entries(STORES)],filters.store);
 const check=input('','','checkbox');check.checked=filters.discounted;
 add(form,label('Produit',q),label('Magasin le moins cher',store),add(el('label','','inline'),check,el('span','Rabais seulement')));
 submit(form,loading?'Recherche…':'Rechercher',()=>{filters={q:q.value,store:store.value,discounted:check.checked,offset:0,limit:30};return runSearch();});
 form.querySelector('button').disabled=loading;
 add(s,form,el('small','Le filtre ne représente pas tout l’assortiment du magasin. Prix indicatifs, à vérifier chez le détaillant.'));
 add(s,add(el('p'),link('Tester la recherche directement sur épiceries.ca','https://epiceries.ca/api?endpoint=search&'+new URLSearchParams({q:filters.q||'poulet',limit:'2',pretty:'1'}).toString())));
 if(results){
  for(const p of results.results){
   const a=add(el('article'),el('h3',p.name),el('p',STORES[p.store]+' · '+money(p.price)+(p.size?' · '+p.size:'')),el('small',unitPrice(p)?money(unitPrice(p).value)+' / '+unitPrice(p).unit:'Prix unitaire non précisé'),el('p',p.updated?'Relevé : '+p.updated.slice(0,10)+(Date.now()-Date.parse(p.updated)>8*86400000?' · Ancien prix non confirmé':''):'Date de relevé inconnue'));
   const fav=state.favorites.some(x=>x.id===p.id);
   add(a,add(el('div','','row'),button(isAdded(p)?'✓ Dans la liste':'+ Ajouter à l’épicerie',()=>addProduct(p),isAdded(p)?'added-btn':'primary'),button('Voir l’épicerie',()=>navigate('Épicerie')),button('Acheter en lot / congeler',()=>buyBulk(p)),button(fav?'Retirer le favori':'Favori',()=>change(st=>{st.favorites=fav?st.favorites.filter(x=>x.id!==p.id):[...st.favorites,{id:p.id,name:p.name}];})),link('Fiche produit','https://epiceries.ca/view?i='+encodeURIComponent(p.id))));
   s.append(a);
  }
  const row=el('div','','row');if(filters.offset>0)row.append(button('Précédent',()=>runSearch(Math.max(0,filters.offset-filters.limit))));if(results.hasMore)row.append(button('Suivant',()=>runSearch(filters.offset+filters.limit)));s.append(row);
 }
 if(state.favorites.length){s.append(el('h3','Favoris'));for(const f of state.favorites)s.append(add(el('div','','row'),el('span',f.name,'grow'),link('Fiche','https://epiceries.ca/view?i='+encodeURIComponent(f.id)),button('Retirer',()=>change(st=>{st.favorites=st.favorites.filter(x=>x.id!==f.id);}))));}
 return s;
}
function recipeView(){
 const s=section('Recettes');s.append(el('p','Recettes Cooklang : exemples et adaptations originales. Réglages à adapter aux appareils; recettes non validées en cuisine.'));
 for(const r of recipes){
  const a=add(el('article'),el('h3',r.name),el('p',r.equipment.join(' · ')+' · '+r.time));
  add(a,button('Afficher la recette',async()=>{const res=await fetch('./recipes/'+encodeURIComponent(r.file));if(!res.ok)throw new Error('Recette indisponible.');let pre=a.querySelector('pre');if(!pre){pre=el('pre');a.append(pre);}pre.textContent=await res.text();}));
  const structured=catalog?.recipes.find(x=>x.id===r.id);
  if(structured){const quantities=scale(structured,state.portions);a.append(el('small',state.portions+' portions · '+structured.cuisine));a.append(button('Ingrédients ajustés',()=>{let list=a.querySelector('ul');if(list){list.remove();return;}list=el('ul');for(const x of quantities){const i=catalog.ingredients.find(i=>i.id===x.id);list.append(el('li',i.name+' : '+formatQty(x.qty,i.unit)));}a.append(list);}));}
  s.append(a);
 }
 return s;
}
function planningPanel(){
 const p=section('Planificateur intelligent');
 if(!catalog)return add(p,el('p','Catalogue de planification non disponible. Actualiser la page.'));
 const count=select([['3','3 jours'],['5','5 jours'],['7','7 jours']],'7'),duration=select([['45','45 min maximum'],['90','90 min maximum'],['480','Inclure la mijoteuse']],'480');
 const portions=input('',String(state.portions),'number');portions.min='1';portions.max='30';portions.required=true;
 add(p,el('h3','1 · Choisir les repas'),el('p','Trois options distinctes par jour libre, selon le catalogue disponible. Les choix peuvent se répéter entre les jours; sélectionner une option par jour ou passer.'),label('Nombre de nouveaux repas',count),label('Durée totale maximale',duration),label('Portions par repas',portions));
 const gen=button(planningBusy?'Analyse…':'Proposer des repas',async()=>{
  if(planningBusy)return;
  const n=Number(portions.value),c=Number(count.value),m=Number(duration.value);
  if(!Number.isInteger(n)||n<1||n>30)throw Error('Portions invalides.');
  planningBusy=true;gen.disabled=true;gen.textContent='Analyse…';
  try{const groups=await getPlanningGroups();proposal={...proposeOptions(catalog,{menus:state.menus,portions:n,groups,stocks:state.stocks,count:c,maxMinutes:m}),portions:n,menuKey:JSON.stringify(state.menus),stockKey:JSON.stringify(state.stocks)};selectedMeals={};}
  finally{planningBusy=false;gen.disabled=false;gen.textContent='Proposer des repas';if(tab==='Menus')render();}
 },'primary');
 add(p,gen);
 if(proposal){
  add(p,el('h3','Suggestions'),el('p',proposal.offerCount+' ingrédients associés à des offres récentes et comparables. '+proposal.days.length+' jours proposés.'));
  if(!proposal.offerCount)add(p,el('small','Aucune offre récente compatible : suggestions selon le catalogue et les stocks.'));
  if(!proposal.days.length)add(p,el('p','Aucun créneau libre ou aucune recette compatible.'));
  for(const day of proposal.days){
   const a=add(el('article'),el('h3',day.day));
   const choice=select([['','Choisir un repas'],...day.options.map(m=>[m.recipe.id,m.recipe.name]),['skip','Passer ce jour']],selectedMeals[day.day]||'');
   choice.onchange=()=>{selectedMeals[day.day]=choice.value;};add(a,label('Choix '+day.day,choice));
   for(const meal of day.options)add(a,el('p',meal.recipe.name+' · '+meal.recipe.minutes+' min · '+meal.recipe.equipment.join(' / ')),el('small',meal.matches+' aubaine(s) · '+meal.available+' ingrédient(s) en stock · '+(meal.priced?'Coût partiel '+money(meal.partialCost):'Prix non disponible')));
   p.append(a);
  }
  if(proposal.days.length)add(p,button('Confirmer les repas sélectionnés',async()=>{
    if(!proposal||proposal.menuKey!==JSON.stringify(state.menus)||proposal.stockKey!==JSON.stringify(state.stocks))throw Error('Le menu ou le stock a changé : générer de nouvelles suggestions.');
    if(proposal.days.some(d=>!selectedMeals[d.day]))throw Error('Choisir un repas ou passer chaque jour.');
    if(state.portions!==proposal.portions&&Object.keys(state.menus).length&&!confirm('Modifier les portions de tous les repas de la semaine ?'))return;
    const chosen=proposal.days.flatMap(d=>d.options.filter(m=>m.recipe.id===selectedMeals[d.day]).map(m=>({day:d.day,name:m.recipe.name})));
    if(!chosen.length)throw Error('Sélectionner au moins un repas.');
    const n=proposal.portions;proposal=null;
    await change(st=>{for(const m of chosen)if(!st.menus[m.day])st.menus[m.day]=m.name;st.portions=n;});
    confirmedKey=JSON.stringify([state.menus,state.portions]);render();
  },'primary'));
 }
 const req=requirements(catalog,state.menus,state.portions,state.stocks),key=JSON.stringify([state.menus,state.portions,state.stocks]),menuKey=JSON.stringify([state.menus,state.portions]);
 if(reviewKey!==key){review={};reviewKey=key;}
 add(p,el('h3','2 · Valider les ingrédients'),el('p','Besoins consolidés · '+state.portions+' portions par repas. Vérifier physiquement les quantités disponibles, même si le stock est déjà enregistré. La validation est conservée pendant la session.'));
 if(req.unrecognized.length)add(p,el('p','Repas hors catalogue, non calculés : '+req.unrecognized.join(' ; ')));
 if(!req.rows.length)add(p,el('small','Planifier une recette du catalogue pour calculer les besoins.'));
 if(req.rows.length&&confirmedKey!==menuKey)add(p,button('Confirmer le menu actuel',()=>{confirmedKey=menuKey;render();},'primary'));
 if(confirmedKey===menuKey){
  for(const x of req.rows){
   const a=add(el('article','','stock-review'),el('h4',x.name+' · '+formatQty(x.qty,x.unit)+' requis'));
   const saved=review[x.id]||{stock:x.stock,confirmed:false};review[x.id]=saved;
   const n=input('',String(saved.stock),'number');n.min='0';n.step='any';
   const ck=input('','','checkbox');ck.checked=saved.confirmed;
   const remaining=el('small','À acheter : '+formatQty(Math.max(0,x.qty-saved.stock),x.unit));
   n.oninput=()=>{saved.stock=n.value.trim()===''?NaN:Number(n.value);saved.confirmed=false;ck.checked=false;remaining.textContent=Number.isFinite(saved.stock)&&saved.stock>=0?'À acheter : '+formatQty(Math.max(0,x.qty-saved.stock),x.unit):'Quantité invalide';};
   ck.onchange=()=>{saved.confirmed=ck.checked;};
   add(a,label('Quantité présente ('+x.unit+') — '+x.name,n),add(el('label','','inline'),ck,el('span','Vérifié — '+x.name)),remaining);
   if(x.uncertain)a.append(el('small','Stock précédemment non interprétable : vérifier.'));
   p.append(a);
  }
  if(req.rows.length)add(p,el('h3','3 · Préparer la commande'),button('Générer la liste d’épicerie',async()=>{
   if(reviewKey!==JSON.stringify([state.menus,state.portions,state.stocks]))throw Error('Le menu ou le stock a changé.');
   const checked=reviewedRequirements(req.rows,review);
   if(req.unrecognized.length)throw Error('Compléter les repas hors catalogue avant de générer la commande.');
   if(!confirm('Préparer la liste de commande avec les quantités vérifiées ? Les lignes manuelles restent dans la liste.'))return;
   await change(st=>{st.cart=mergeCart(st.cart,checked);});navigate('Épicerie');
  },'primary'));
 }
 return p;
}
function menuView(){
 const s=section('Menus hebdomadaires');s.append(planningPanel(),el('p','Saisir un repas par jour. Les menus sont conservés sur cet appareil.'));
 for(const d of DAYS){const f=el('form'),n=input('Ex. Dahl de lentilles',state.menus[d]||'');const datalist=el('datalist');datalist.id='recipes-'+d;for(const r of recipes){const o=el('option');o.value=r.name;datalist.append(o);}n.setAttribute('list',datalist.id);add(f,label(d,n),datalist);submit(f,'Enregistrer '+d,()=>change(st=>{const v=n.value.trim();if(v)st.menus[d]=v;else delete st.menus[d];}));s.append(add(el('article'),f));}
 return s;
}
function cartView(){
 const s=section('Liste d’épicerie'),f=el('form'),name=input('Ex. Lait'),qty=input('Ex. 2 L','1');name.required=qty.required=true;add(f,label('Produit',name),label('Quantité / format',qty));submit(f,'Ajouter',()=>change(st=>st.cart.push({id:uid(),name:name.value.trim(),qty:qty.value.trim(),done:false})));s.append(f);
 for(const p of state.cart){
  if(p.bulk){
   const a=add(el('article'),el('h3',p.name),el('small',(STORES[p.bulk.store]||p.bulk.store)+' · '+p.qty+' · Achat en lot'),el('p','Prix relevé : '+money(p.bulk.price)+' · '+(p.bulk.size||'format à vérifier')+' · '+(p.bulk.updated.slice(0,10)||'date inconnue')));
   if(p.done)a.append(el('p','Réception enregistrée.'));
   else{
    const n=input('',String(p.bulk.packages),'number');n.min='1';n.max='99';n.step='1';
    a.append(label('Nombre de paquets',n),button('Modifier le lot',()=>change(st=>changePackages(st.cart.find(x=>x.id===p.id),Number(n.value)))));
    const details=el('details');details.append(el('summary','Réception et congélation Chef Preserve'));
    const options=catalog?.ingredients.filter(i=>i.unit==='g')||[];
    const ingredient=select([['','Choisir un ingrédient'],...options.map(i=>[i.name,i.name]),['other','Autre aliment']],'');
    const custom=input('Nom exact de l’aliment'),grams=input('Ex. 2400','','number'),bags=input('Ex. 4','','number'),date=input('',new Date().toLocaleDateString('en-CA'),'date');
    // Use local calendar date, independent of locale formatting.
    const today=new Date();date.value=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
    grams.min='1';grams.step='any';bags.min='1';bags.max='200';bags.step='1';
    details.append(el('p','Peser uniquement la quantité réellement mise au congélateur. Les achats non reçus ne sont pas ajoutés au stock.'),label('Ingrédient à stocker',ingredient),label('Autre nom (si nécessaire)',custom),label('Poids réellement congelé (g)',grams),label('Nombre de sacs',bags),label('Date de congélation',date),button('Confirmer la réception et congeler',async()=>{
     const name=ingredient.value==='other'?custom.value:ingredient.value;
     await change(st=>receiveBulk(st,p.id,{name,grams:Number(grams.value),bags:Number(bags.value),date:date.value},uid));
    },'primary'),button('Réception sans congélation',async()=>{if(confirm('Confirmer la réception sans ajouter de stock ?'))await change(st=>{st.cart.find(x=>x.id===p.id).done=true;});}));
    a.append(details);
   }
   a.append(button('Retirer',()=>change(st=>{st.cart=st.cart.filter(x=>x.id!==p.id);})));s.append(a);continue;
  }
  const ck=input('','','checkbox');ck.checked=p.done;ck.onchange=()=>change(st=>{st.cart.find(x=>x.id===p.id).done=ck.checked;}).catch(e=>{ck.checked=p.done;msg(e.message);});
  const quantity=input('Quantité',p.qty);quantity.setAttribute('aria-label','Quantité '+p.name);
  s.append(add(el('article'),add(el('label','','inline'),ck,el('span',p.name)),add(el('div','','row'),quantity,button('Modifier',()=>change(st=>{st.cart.find(x=>x.id===p.id).qty=quantity.value.trim();})),button('Retirer',()=>change(st=>{st.cart=st.cart.filter(x=>x.id!==p.id);})))));
 }
 s.append(el('h3','Commande pour livraison'),el('p','Vérifier les formats et prix chez le détaillant, puis choisir le créneau de livraison. Aucun achat ou paiement automatique.'));
 s.append(button('Copier la liste non cochée',async()=>{await navigator.clipboard.writeText(listText(state.cart));msg('Liste copiée.');}));
 const delivery=select([['https://www.maxi.ca/','Maxi'],['https://www.superc.ca/','Super C'],['https://www.iga.net/','IGA'],['https://www.metro.ca/','Metro'],['https://www.walmart.ca/','Walmart'],['https://www.provigo.ca/','Provigo']],'https://www.maxi.ca/');
 s.append(label('Détaillant pour la commande',delivery),button('Ouvrir le site de commande',()=>{if(!state.cart.some(x=>!x.done))throw Error('La liste est vide.');window.location.assign(delivery.value);},'primary'));
 s.append(add(el('p'),link('Maxi','https://www.maxi.ca/'),' · ',link('Super C','https://www.superc.ca/'),' · ',link('IGA','https://www.iga.ca/'),' · ',link('Metro','https://www.metro.ca/'),' · ',link('Walmart','https://www.walmart.ca/'),' · ',link('Provigo','https://www.provigo.ca/')));
 return s;
}
function stockView(){
 const s=section('Stocks'),f=el('form'),name=input('Ex. Poulet'),qty=input('Ex. 900 g'),place=select(['Réfrigérateur','Congélateur','Garde-manger'].map(v=>[v,v]),'Congélateur');name.required=qty.required=true;add(f,label('Aliment',name),label('Quantité approximative',qty),label('Emplacement',place));submit(f,'Ajouter au stock',()=>change(st=>st.stocks.push({id:uid(),name:name.value.trim(),qty:qty.value.trim(),place:place.value})));s.append(f);
 for(const p of state.stocks){
  const quantity=input('Quantité',p.qty);quantity.setAttribute('aria-label','Stock '+p.name);
  const article=add(el('article'),el('h3',p.name),el('small',p.place),quantity);
  if(p.frozen){
   const bags=input('',String(p.frozen.bags),'number');bags.min='1';bags.max='200';bags.step='1';
   article.append(el('p','Chef Preserve · Congelé le '+p.frozen.date+' · '+p.frozen.bags+' sac(s)'),label('Sacs restants',bags),button('Modifier',()=>change(st=>{const n=Number(bags.value);if(!Number.isInteger(n)||n<1||n>200||!/^\d+(?:[.,]\d+)?\s*g$/i.test(quantity.value.trim())||!(Number(quantity.value.trim().replace(',','.').replace(/\s*g$/i,''))>0))throw Error('Indiquer le poids restant en g et le nombre de sacs. Retirer le lot s’il est épuisé.');const v=st.stocks.find(x=>x.id===p.id);v.qty=quantity.value.trim();v.frozen.bags=n;})));
  }else article.append(button('Modifier',()=>change(st=>{st.stocks.find(x=>x.id===p.id).qty=quantity.value.trim();})));
  article.append(button('Retirer',()=>change(st=>{st.stocks=st.stocks.filter(x=>x.id!==p.id);})));s.append(article);
 }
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
 const file=input('','','file');file.accept='.json,application/json';s.append(el('p','Stockage : '+storage.mode()+' · Version 0.3.2'));s.append(el('p','Exporter régulièrement : les données locales peuvent être effacées par le navigateur. Aucun transfert vers GitHub.'));
 s.append(button('Exporter JSON',()=>{const a=el('a');const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.href=url;a.download='cuisine-familiale.local.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
 s.append(label('Importer une sauvegarde',file),button('Restaurer (remplace les données)',async()=>{const selected=file.files[0];if(!selected)throw new Error('Choisir un fichier JSON.');if(selected.size>2000000)throw new Error('Fichier trop volumineux.');const next=validateState(JSON.parse(await selected.text()));if(confirm('Remplacer toutes les données locales ?'))await change(st=>Object.assign(st,next));}));
 return s;
}
(async()=>{
 window.cuisineStarted=true;render();
 try{state=await storage.open();}catch(e){storage.temporary();msg('Stockage inaccessible : '+e.message+' — mode temporaire.');}
 ready=true;render();
 try{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),7000);try{const res=await fetch('./data/recipes.json',{signal:controller.signal});if(!res.ok)throw new Error('Catalogue HTTP '+res.status);recipes=await res.json();if(!Array.isArray(recipes))throw new Error('Catalogue invalide');const plan=await fetch('./data/planning.json',{signal:controller.signal});if(!plan.ok)throw Error('Catalogue de planification HTTP '+plan.status);catalog=validateCatalog(await plan.json());}finally{clearTimeout(timeout);}}catch(e){msg('Catalogue indisponible : '+e.message);}render();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>{console.warn('Cache hors ligne indisponible',e);});
})().catch(e=>{msg('Erreur de démarrage : '+e.message);});
