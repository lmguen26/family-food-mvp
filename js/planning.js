import {norm,unitPrice,eligible} from './deals-core.js?v=030';
const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function validateCatalog(c){
 if(c?.version!==1||!Array.isArray(c.ingredients)||!Array.isArray(c.recipes))throw Error('Catalogue invalide');
 const ids=new Set(),names=new Set(),rid=new Set(),rnames=new Set();
 for(const i of c.ingredients){if(!i?.id||!i.name||ids.has(i.id)||names.has(norm(i.name))||!['g','ml','unité'].includes(i.unit)||!(i.query===null||typeof i.query==='string'))throw Error('Ingrédient invalide');ids.add(i.id);names.add(norm(i.name));}
 for(const r of c.recipes){if(!r?.id||rid.has(r.id)||!r.name||rnames.has(r.name)||!Number.isInteger(r.servings)||r.servings<1||!Number.isFinite(r.minutes)||r.minutes<1||!r.protein||!r.cuisine||!Array.isArray(r.equipment)||!Array.isArray(r.ingredients)||!r.ingredients.length||!r.ingredients.every(i=>ids.has(i.id)&&Number.isFinite(i.qty)&&i.qty>0)||new Set(r.ingredients.map(i=>i.id)).size!==r.ingredients.length)throw Error('Recette invalide');rid.add(r.id);rnames.add(r.name);}
 return c;
}
export function scale(recipe,portions){if(!Number.isInteger(portions)||portions<1||portions>30)throw Error('Portions invalides');return recipe.ingredients.map(i=>({...i,qty:i.qty*portions/recipe.servings}));}
export function quantity(text,unit){
 const m=String(text).trim().replace(',','.').match(/^(\d+(?:\.\d+)?)\s*(kg|g|l|ml|unités?|u)?$/i);
 if(!m)return null;const n=Number(m[1]),u=(m[2]||'').toLowerCase();
 if(!Number.isFinite(n)||n<0)return null;
 if(unit==='g'&&(u==='kg'||u==='g'))return n*(u==='kg'?1000:1);
 if(unit==='ml'&&(u==='l'||u==='ml'))return n*(u==='l'?1000:1);
 if(unit==='unité'&&(!u||u==='u'||u.startsWith('unité')))return n;
 return null;
}
const fresh=(date,now)=>{const t=Date.parse(date);return Number.isFinite(t)&&t<=now&&now-t<=8*86400000;};
export function offerIndex(groups,catalog,now=Date.now()){
 const out=new Map();
 for(const g of groups||[]){if(!fresh(g.updatedAt,now))continue;
 for(const item of g.items||[]){const p=item.product;if(item.stale||!p||p.discounted!==true||!fresh(p.updated,now))continue;
 for(const i of catalog.ingredients){if(!i.query||norm(i.query)!==norm(item.query)||!eligible(p.name,i.query))continue;
 const name=norm(p.name);if(i.id==='poulet'&&/\b(avec dos|avec os|avec peau)\b/.test(name))continue;
 if(i.id==='saumon'&&/\b(entier|entiers)\b/.test(name))continue;
 // Never assume fish fillets/whole, bone-in meat, or raw/cooked equivalents. Prices are indicative only.
 const u=unitPrice(p),wanted={g:'kg',ml:'L','unité':'unité'}[i.unit];
 if(u?.unit!==wanted)continue;
 const old=out.get(i.id);if(!old||u.value<old.unit.value)out.set(i.id,{product:p,unit:u,history:item.history||null});
 }}}
 return out;
}
export function stockIndex(stocks,catalog){
 const known=new Map(),unknown=new Set();
 for(const s of stocks||[]){const i=catalog.ingredients.find(i=>norm(i.name)===norm(s.name));if(!i)continue;
 const q=quantity(s.qty,i.unit);if(q===null){unknown.add(i.id);continue;}known.set(i.id,(known.get(i.id)||0)+q);}
 return {known,unknown};
}
export function evaluate(recipe,catalog,portions,offers,stocks){
 const rows=scale(recipe,portions).map(i=>{const a=catalog.ingredients.find(a=>a.id===i.id),o=offers.get(i.id),stock=stocks.known.get(i.id)||0,need=Math.max(0,i.qty-stock),factor=a.unit==='unité'?1:1000;
 return {...i,name:a.name,unit:a.unit,stock,need,offer:o||null,cost:o?need/factor*o.unit.value:null,uncertain:stocks.unknown.has(i.id)};});
 const matches=rows.filter(r=>r.offer&&r.need>0).length,available=rows.filter(r=>r.stock>=r.qty).length;
 return {recipe,rows,matches,available,score:Math.round(100*(2*matches+available)/(2*rows.length)),partialCost:rows.reduce((n,r)=>n+(r.cost||0),0),priced:rows.filter(r=>r.cost!==null&&r.need>0).length,missingPrices:rows.filter(r=>r.need>0&&r.cost===null).length};
}
export function propose(catalog,{menus={},portions=4,groups=[],stocks=[],count=5,maxMinutes=480,now=Date.now()}={}){
 if(!Number.isInteger(count)||count<1||count>7)throw Error('Nombre de repas invalide');
 const offers=offerIndex(groups,catalog,now),stock=stockIndex(stocks,catalog),used=new Set(Object.values(menus)),protein=new Map();
 const available=DAYS.filter(d=>!menus[d]).slice(0,count),result=[];
 // Reserve stock for existing recognized meals before suggesting new ones.
 function reserve(r){for(const i of scale(r,portions))stock.known.set(i.id,Math.max(0,(stock.known.get(i.id)||0)-i.qty));protein.set(r.protein,(protein.get(r.protein)||0)+1);}
 for(const d of DAYS){const r=catalog.recipes.find(r=>r.name===menus[d]);if(r)reserve(r);}
 for(const day of available){
 const choices=catalog.recipes.filter(r=>!used.has(r.name)&&r.minutes<=maxMinutes).map(r=>evaluate(r,catalog,portions,offers,stock));
 choices.sort((a,b)=>(b.score-15*(protein.get(b.recipe.protein)||0))-(a.score-15*(protein.get(a.recipe.protein)||0))||b.matches-a.matches||a.recipe.minutes-b.recipe.minutes||a.recipe.id.localeCompare(b.recipe.id));
 if(!choices.length)break;const best=choices[0];result.push({day,...best});used.add(best.recipe.name);reserve(best.recipe);
 }
 return {meals:result,offerCount:offers.size,requested:available.length};
}
export function requirements(catalog,menus,portions,stocks){
 const totals=new Map(),unrecognized=[];
 for(const d of DAYS){if(!menus[d])continue;const r=catalog.recipes.find(r=>r.name===menus[d]);if(!r){unrecognized.push(d+' : '+menus[d]);continue;}
 for(const i of scale(r,portions))totals.set(i.id,(totals.get(i.id)||0)+i.qty);}
 const s=stockIndex(stocks,catalog);
 const rows=[...totals].map(([id,qty])=>{const i=catalog.ingredients.find(x=>x.id===id),stock=s.known.get(id)||0;return {id,name:i.name,unit:i.unit,qty,stock,need:Math.max(0,qty-stock),uncertain:s.unknown.has(id)};});
 return {rows,unrecognized};
}
export function formatQty(n,u){return String(Math.round(n*100)/100).replace('.',',')+' '+u;}
export function mergeCart(cart,rows){
 // Existing manual or completed entries are never overwritten. Stable generated IDs prevent duplicate generation.
 const manual=cart.filter(x=>!x.id.startsWith('plan:')||x.done);
 const completed=new Set(manual.filter(x=>x.done).map(x=>x.id));
 if(rows.some(r=>r.need>0&&completed.has('plan:'+r.id)))throw Error('Des achats générés sont déjà cochés. Vérifier le stock et retirer ces lignes avant de régénérer.');
 return [...manual,...rows.filter(r=>r.need>0).map(r=>({id:'plan:'+r.id,name:r.name,qty:formatQty(r.unit==='unité'?Math.ceil(r.need):Math.ceil(r.need*100)/100,r.unit),done:false}))];
}

export function proposeOptions(catalog,opts={}){
 const {menus={},portions=4,groups=[],stocks=[],count=7,maxMinutes=480,now=Date.now()}=opts;
 const base=propose(catalog,opts),offers=offerIndex(groups,catalog,now),stock=stockIndex(stocks,catalog);
 const used=new Set(Object.values(menus));
 for(const r of catalog.recipes.filter(r=>used.has(r.name)))for(const i of scale(r,portions))stock.known.set(i.id,Math.max(0,(stock.known.get(i.id)||0)-i.qty));
 const ranked=catalog.recipes.filter(r=>!used.has(r.name)&&r.minutes<=maxMinutes).map(r=>evaluate(r,catalog,portions,offers,stock)).sort((a,b)=>b.score-a.score||a.recipe.minutes-b.recipe.minutes||a.recipe.id.localeCompare(b.recipe.id));
 return {...base,days:base.meals.map((m,index)=>{
  const options=[m];const offset=ranked.length?index%ranked.length:0;
  const rotated=[...ranked.slice(offset),...ranked.slice(0,offset)];
  for(const v of [...rotated.filter(v=>v.recipe.protein!==m.recipe.protein),...rotated]){if(options.length>=3)break;if(!options.some(o=>o.recipe.id===v.recipe.id))options.push(v);}
  return {day:m.day,options};
 })};
}
export function reviewedRequirements(rows,review){
 if(!rows.every(r=>review[r.id]?.confirmed===true&&typeof review[r.id].stock==='number'&&Number.isFinite(review[r.id].stock)&&review[r.id].stock>=0))throw Error('Valider chaque ingrédient avant de préparer la commande.');
 return rows.map(r=>({...r,stock:review[r.id].stock,need:Math.max(0,r.qty-review[r.id].stock),uncertain:false}));
}
