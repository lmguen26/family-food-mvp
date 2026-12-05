import {DAYS,STORES,EQUIPMENT,emptyState,validateState,listText,clone} from './core.js?v=011';
import {search} from './api.js?v=011';
import {dealsPanel} from './deals.js?v=021';
import * as storage from './storage.js?v=011';
const $=s=>document.querySelector(s), main=$('#main'), nav=$('#nav'), notice=$('#notice');
const sections=['Accueil','Aubaines','Rabais','Recettes','Menus','Épicerie','Stocks','Cuisine','Paramètres'];
let state=emptyState(),tab='Accueil',recipes=[],ready=false,writing=false,loading=false;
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
function navigate(t){tab=t;msg('');render();}
function render(){
 nav.replaceChildren();for(const t of sections){const b=button(t,()=>navigate(t));if(t===tab)b.setAttribute('aria-current','page');nav.append(b);}
 main.replaceChildren();if(!ready){main.append(el('p','Chargement ou stockage local indisponible.'));return;}
 const views={Accueil:home,Aubaines:()=>dealsPanel({onAdd:p=>change(st=>st.cart.push({id:uid(),name:p.name,qty:'1',done:false}))}),Rabais:deals,Recettes:recipeView,Menus:menuView,Épicerie:cartView,Stocks:stockView,Cuisine:cookView,Paramètres:settings};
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
 submit(form,loading?'Recherche…':'Rechercher',()=>{filters={q:q.value,store:store.value,discounted:check.checked,offset:0};return runSearch();});
 form.querySelector('button').disabled=loading;
 add(s,form,el('small','Le filtre ne représente pas tout l’assortiment du magasin. Prix indicatifs, à vérifier chez le détaillant.'));
 add(s,add(el('p'),link('Tester la recherche directement sur épiceries.ca','https://epiceries.ca/api?endpoint=search&'+new URLSearchParams({q:filters.q||'poulet',limit:'2',pretty:'1'}).toString())));
 if(results){
  for(const p of results.results){
   const a=add(el('article'),el('h3',p.name),el('p',STORES[p.store]+' · '+money(p.price)+(p.size?' · '+p.size:'')),el('small',p.unitPrice?.raw&&typeof p.unitPrice.raw==='string'?p.unitPrice.raw:'Prix unitaire non précisé'),el('p',p.updated?'Relevé : '+p.updated.slice(0,10):'Date de relevé inconnue'));
   const fav=state.favorites.some(x=>x.id===p.id);
   add(a,add(el('div','','row'),button('Ajouter à l’épicerie',()=>change(st=>st.cart.push({id:uid(),name:p.name,qty:'1',done:false}))),button(fav?'Retirer le favori':'Favori',()=>change(st=>{st.favorites=fav?st.favorites.filter(x=>x.id!==p.id):[...st.favorites,{id:p.id,name:p.name}];})),link('Fiche produit','https://epiceries.ca/view?i='+encodeURIComponent(p.id))));
   s.append(a);
  }
  const row=el('div','','row');if(filters.offset>0)row.append(button('Précédent',()=>runSearch(Math.max(0,filters.offset-30))));if(results.hasMore)row.append(button('Suivant',()=>runSearch(filters.offset+30)));s.append(row);
 }
 if(state.favorites.length){s.append(el('h3','Favoris'));for(const f of state.favorites)s.append(add(el('div','','row'),el('span',f.name,'grow'),link('Fiche','https://epiceries.ca/view?i='+encodeURIComponent(f.id)),button('Retirer',()=>change(st=>{st.favorites=st.favorites.filter(x=>x.id!==f.id);}))));}
 return s;
}
function recipeView(){
 const s=section('Recettes');s.append(el('p','Exemples originaux Cooklang. Quantités et réglages à adapter à vos appareils.'));
 for(const r of recipes){
  const a=add(el('article'),el('h3',r.name),el('p',r.equipment.join(' · ')+' · '+r.time));
  add(a,button('Afficher la recette',async()=>{const res=await fetch('./recipes/'+encodeURIComponent(r.file));if(!res.ok)throw new Error('Recette indisponible.');let pre=a.querySelector('pre');if(!pre){pre=el('pre');a.append(pre);}pre.textContent=await res.text();}));
  s.append(a);
 }
 return s;
}
function menuView(){
 const s=section('Menus hebdomadaires');s.append(el('p','Saisir un repas par jour. Les menus sont conservés sur cet appareil.'));
 for(const d of DAYS){const f=el('form'),n=input('Ex. Dahl de lentilles',state.menus[d]||'');const datalist=el('datalist');datalist.id='recipes-'+d;for(const r of recipes){const o=el('option');o.value=r.name;datalist.append(o);}n.setAttribute('list',datalist.id);add(f,label(d,n),datalist);submit(f,'Enregistrer '+d,()=>change(st=>{const v=n.value.trim();if(v)st.menus[d]=v;else delete st.menus[d];}));s.append(add(el('article'),f));}
 return s;
}
function cartView(){
 const s=section('Liste d’épicerie'),f=el('form'),name=input('Ex. Lait'),qty=input('Ex. 2 L','1');name.required=qty.required=true;add(f,label('Produit',name),label('Quantité / format',qty));submit(f,'Ajouter',()=>change(st=>st.cart.push({id:uid(),name:name.value.trim(),qty:qty.value.trim(),done:false})));s.append(f);
 for(const p of state.cart){const ck=input('','','checkbox');ck.checked=p.done;ck.onchange=()=>change(st=>{st.cart.find(x=>x.id===p.id).done=ck.checked;}).catch(e=>{ck.checked=p.done;msg(e.message);});
 const quantity=input('Quantité',p.qty);quantity.setAttribute('aria-label','Quantité '+p.name);
 s.append(add(el('article'),add(el('label','','inline'),ck,el('span',p.name)),add(el('div','','row'),quantity,button('Modifier',()=>change(st=>{st.cart.find(x=>x.id===p.id).qty=quantity.value.trim();})),button('Retirer',()=>change(st=>{st.cart=st.cart.filter(x=>x.id!==p.id);})))));}
 s.append(button('Copier la liste non cochée',async()=>{await navigator.clipboard.writeText(listText(state.cart));msg('Liste copiée.');}));
 s.append(add(el('p'),link('Maxi','https://www.maxi.ca/'),' · ',link('Super C','https://www.superc.ca/'),' · ',link('IGA','https://www.iga.ca/'),' · ',link('Metro','https://www.metro.ca/'),' · ',link('Walmart','https://www.walmart.ca/'),' · ',link('Provigo','https://www.provigo.ca/')));
 return s;
}
function stockView(){
 const s=section('Stocks'),f=el('form'),name=input('Ex. Poulet'),qty=input('Ex. 900 g'),place=select(['Réfrigérateur','Congélateur','Garde-manger'].map(v=>[v,v]),'Congélateur');name.required=qty.required=true;add(f,label('Aliment',name),label('Quantité approximative',qty),label('Emplacement',place));submit(f,'Ajouter au stock',()=>change(st=>st.stocks.push({id:uid(),name:name.value.trim(),qty:qty.value.trim(),place:place.value})));s.append(f);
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
 const file=input('','','file');file.accept='.json,application/json';s.append(el('p','Stockage : '+storage.mode()+' · Version 0.2.1'));s.append(el('p','Exporter régulièrement : les données locales peuvent être effacées par le navigateur. Aucun transfert vers GitHub.'));
 s.append(button('Exporter JSON',()=>{const a=el('a');const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.href=url;a.download='cuisine-familiale.local.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
 s.append(label('Importer une sauvegarde',file),button('Restaurer (remplace les données)',async()=>{const selected=file.files[0];if(!selected)throw new Error('Choisir un fichier JSON.');if(selected.size>2000000)throw new Error('Fichier trop volumineux.');const next=validateState(JSON.parse(await selected.text()));if(confirm('Remplacer toutes les données locales ?'))await change(st=>Object.assign(st,next));}));
 return s;
}
(async()=>{
 window.cuisineStarted=true;render();
 try{state=await storage.open();}catch(e){storage.temporary();msg('Stockage inaccessible : '+e.message+' — mode temporaire.');}
 ready=true;render();
 try{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),7000);try{const res=await fetch('./data/recipes.json',{signal:controller.signal});if(!res.ok)throw new Error('Catalogue HTTP '+res.status);recipes=await res.json();if(!Array.isArray(recipes))throw new Error('Catalogue invalide');}finally{clearTimeout(timeout);}}catch(e){recipes=[];msg('Catalogue indisponible : '+e.message);}render();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>{console.warn('Cache hors ligne indisponible',e);});
})().catch(e=>{msg('Erreur de démarrage : '+e.message);});
