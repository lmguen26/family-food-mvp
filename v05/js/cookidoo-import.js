// Private Cookidoo imports; never execute imported strings or infer quantities.
const str=(v,n=1000)=>typeof v==='string'&&v.length>0&&v.length<=n;
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e7;
export const normalized=v=>String(v).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/æ/g,'ae').trim().replace(/\s+/g,' ');
const aliases={
 'chicken breast':'poulet','chicken breasts':'poulet','poitrine de poulet':'poulet','pechuga de pollo':'poulet',
 'salmon':'saumon','salmon fillet':'saumon','saumon':'saumon','salmón':'saumon',
 'carrot':'carotte','carrots':'carotte','carotte':'carotte','zanahoria':'carotte','zanahorias':'carotte',
 'spinach':'epinards','espinacas':'epinards','épinard':'epinards',
 'onion':'oignon','onions':'oignon','cebolla':'oignon','cebollas':'oignon','oignons':'oignon',
 'milk':'lait','leche':'lait','water':'eau','agua':'eau',
 'garlic':'ail','ajo':'ail','ginger':'gingembre','jengibre':'gingembre',
 'mushrooms':'champignon','champignon':'champignon','champiñones':'champignon',
 'broccoli':'brocoli','brócoli':'brocoli','cauliflower':'chou','coliflor':'chou',
 'ground beef':'boeuf','carne molida de res':'boeuf','shrimp':'crevettes','camarones':'crevettes',
 'red lentils':'lentilles','lentejas rojas':'lentilles','coconut milk':'coco','leche de coco':'coco',
 'soy sauce':'soya','salsa de soja':'soya','sauce soja':'soya','flour':'farine','harina':'farine',
 'potatoes':'patate','papas':'patate','potato':'patate','zucchini':'courgette','calabacín':'courgette'
};
const map=new Map(Object.entries(aliases).map(([k,v])=>[normalized(k),v]));
const vorwerk=new Map([['com.vorwerk.ingredients.Ingredient-rpf-55','oeuf'],['com.vorwerk.ingredients.Ingredient-rpf-54','eau'],['com.vorwerk.ingredients.Ingredient-rpf-46','citron'],['com.vorwerk.ingredients.Ingredient-rpf-565','champignon'],['com.vorwerk.ingredients.Ingredient-rpf-18','oignon']]);
const culinary=new Set(['tsp','tbsp','pinch','sprig','cube']);
const units={g:['g',1],kg:['g',1000],ml:['ml',1],cl:['ml',10],dl:['ml',100],l:['ml',1000],oz:['g',28.349523125],lb:['g',453.59237],'unité':['unité',1]};
export function matchIngredient(i,catalog){
 const key=normalized(i.name).replace(/^(?:de |d['’]|du |des )/,''),id=vorwerk.get(i.source_id),target=id?catalog.ingredients.find(x=>x.id===id):catalog.ingredients.find(x=>normalized(x.name)===key)||catalog.ingredients.find(x=>x.id===map.get(key));
 const unit=Object.hasOwn(units,i.unit)?units[i.unit]:null;
 if(!target)return {id:null,name:null,qty:null,unit:null,status:'unmatched'};
 if(!unit||!finite(i.quantity))return {id:target.id,name:target.name,qty:null,unit:target.unit,status:'quantity_unknown'};
 if(unit[0]!==target.unit)return {id:target.id,name:target.name,qty:null,unit:target.unit,status:'unit_mismatch'};
 return {id:target.id,name:target.name,qty:i.quantity*unit[1],qty_max:i.quantity_max==null?null:i.quantity_max*unit[1],unit:target.unit,status:'review'};
}
export function safeCookidooUrl(value,photo=false){
 if(typeof value!=='string'||value.length>3000)return null;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;const domains=photo?['tmecosys.com','cookidoo.ca','cookidoo.com']:['cookidoo.ca'];return domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d))?u.href:null;}catch{return null;}
}
export const recipeKey=r=>(r.kind||'official')+':'+r.id;
// Nutrition is an opaque JSON source document, not a normalized nutrient table.
// Bound the traversal to avoid oversized or deeply nested input.
export function validateNutrition(value){
 if(value===null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||value.source!=='cookidoo'||Object.keys(value).length!==2||!value.groups||typeof value.groups!=='object')throw Error('Nutrition Cookidoo invalide.');
 let count=0;
 function copy(v,depth){
  if(++count>20000||depth>24)throw Error('Nutrition Cookidoo trop complexe.');
  if(v===null||typeof v==='boolean')return v;
  if(typeof v==='number'&&Number.isFinite(v))return v;
  if(typeof v==='string'&&v.length<=10000)return v;
  if(Array.isArray(v))return v.map(x=>copy(x,depth+1));
  if(v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype){
   const pairs=Object.entries(v);if(pairs.some(([k])=>k.length>300||['__proto__','constructor','prototype'].includes(k)))throw Error('Clé nutrition invalide.');
   return Object.fromEntries(pairs.map(([k,x])=>[k,copy(x,depth+1)]));
  }
  throw Error('Valeur nutrition invalide.');
 }
 return {source:'cookidoo',groups:copy(value.groups,0)};
}
export function validateImport(p){
 if(!p||!['1.0','1.1','1.2','1.3','1.4'].includes(p.version)||p.source!=='cookidoo'||!Array.isArray(p.recipes)||p.recipes.length>300||!Array.isArray(p.failures)||p.failures.length>300)throw Error('Export Cookidoo incompatible.');
 const seen=new Set();
 const recipes=p.recipes.map(r=>{
  if(!r||r.source!=='cookidoo'||!['official','created'].includes(r.kind)||(r.kind==='created'&&!['1.2','1.3','1.4'].includes(p.version))||typeof r.id!=='string'||!(r.kind==='official'?/^r[0-9]{1,20}$/:/^[A-Za-z0-9_-]{1,100}$/).test(r.id)||seen.has(recipeKey(r))||!str(r.title,250)||!(r.servings===null||Number.isInteger(r.servings)&&r.servings>0&&r.servings<=1e7)||!Array.isArray(r.ingredients)||r.ingredients.length>300||!['review_required','unavailable'].includes(r.ingredient_status)||!(r.unrecognized_ingredient_count===null||Number.isInteger(r.unrecognized_ingredient_count)&&r.unrecognized_ingredient_count>=0))throw Error('Recette Cookidoo invalide.');
  if(p.version!=='1.0'&&(r.servings!==null||r.yield_unit!==null||!(r.yield_value===null||Number.isInteger(r.yield_value)&&r.yield_value>0&&r.yield_value<=1e7)))throw Error('Rendement source invalide.');
  const nutrition=p.version==='1.4'?validateNutrition(r.nutrition):null;
  seen.add(recipeKey(r));
  const ingredients=r.ingredients.map(i=>{
   if(!i||!str(i.name,300)||typeof i.original_description!=='string'||i.original_description.length>2000||!(i.preparation===null||typeof i.preparation==='string'&&i.preparation.length<=2000)||!(i.quantity===null||finite(i.quantity))||!(i.unit===null||Object.hasOwn(units,i.unit)||culinary.has(i.unit))||!['parsed_needs_review','unresolved'].includes(i.quantity_status)||((i.quantity===null)!==(i.unit===null))||(i.quantity_status==='unresolved'&&i.quantity!==null))throw Error('Ingrédient Cookidoo invalide.');
   const max=p.version!=='1.0'?i.quantity_max:null;if(!(max===null||finite(max)&&finite(i.quantity)&&max>=i.quantity))throw Error('Intervalle invalide.');
   if(!(i.source_id===undefined||i.source_id===null||str(i.source_id,300)))throw Error('Identifiant ingrédient invalide.');
   return {source_id:i.source_id??null,name:i.name,description:i.original_description,preparation:i.preparation,quantity:i.quantity,quantity_max:max,unit:i.unit,quantity_status:i.quantity_status};
  });
  return {id:r.id,kind:r.kind,image:safeCookidooUrl(r.image,true),url:safeCookidooUrl(r.url),title:r.title,servings:null,yield_value:p.version!=='1.0'?r.yield_value:r.servings,yield_unit:null,ingredients,ingredient_status:r.ingredient_status,unrecognized:r.unrecognized_ingredient_count,nutrition,nutrition_export_version:p.version};
 });
 return {recipes,failures:p.failures.length};
}
export function mergeImports(previous,incoming){
 const rows=new Map(previous.map(r=>[recipeKey(r),r]));for(const r of incoming){const old=rows.get(recipeKey(r));const legacy=r.nutrition_export_version!=='1.4';rows.set(recipeKey(r),legacy&&old?.nutrition_export_version==='1.4'?{...r,nutrition:old.nutrition,nutrition_export_version:'1.4'}:r);}
 if(rows.size>300)throw Error('Limite locale de 300 recettes Cookidoo.');
 return [...rows.values()];
}
export function reviewRecipe(r,catalog){
 return r.ingredients.map(i=>({...i,match:matchIngredient(i,catalog)}));
}
export function cookidooLink(id){if(!/^r[0-9]{1,20}$/.test(id))throw Error('Identifiant invalide');return 'https://cookidoo.ca/recipes/recipe/fr-CA/'+id;}
