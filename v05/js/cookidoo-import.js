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
const units={g:['g',1],kg:['g',1000],ml:['ml',1],cl:['ml',10],dl:['ml',100],l:['ml',1000],oz:['g',28.349523125],lb:['g',453.59237]};
export function matchIngredient(i,catalog){
 const key=normalized(i.name),target=catalog.ingredients.find(x=>normalized(x.name)===key)||catalog.ingredients.find(x=>x.id===map.get(key));
 const unit=Object.hasOwn(units,i.unit)?units[i.unit]:null;
 if(!target)return {id:null,name:null,qty:null,unit:null,status:'unmatched'};
 if(!unit||!finite(i.quantity))return {id:target.id,name:target.name,qty:null,unit:target.unit,status:'quantity_unknown'};
 if(unit[0]!==target.unit)return {id:target.id,name:target.name,qty:null,unit:target.unit,status:'unit_mismatch'};
 return {id:target.id,name:target.name,qty:i.quantity*unit[1],unit:target.unit,status:'review'};
}
export function validateImport(p){
 if(!p||p.version!=='1.0'||p.source!=='cookidoo'||!Array.isArray(p.recipes)||p.recipes.length>300||!Array.isArray(p.failures)||p.failures.length>300)throw Error('Export Cookidoo incompatible.');
 const seen=new Set();
 const recipes=p.recipes.map(r=>{
  if(!r||r.source!=='cookidoo'||r.kind!=='official'||typeof r.id!=='string'||!/^r[0-9]{1,20}$/.test(r.id)||seen.has(r.id)||!str(r.title,250)||!(r.servings===null||Number.isInteger(r.servings)&&r.servings>0&&r.servings<=100)||!Array.isArray(r.ingredients)||r.ingredients.length>300||!['review_required','unavailable'].includes(r.ingredient_status)||!(r.unrecognized_ingredient_count===null||Number.isInteger(r.unrecognized_ingredient_count)&&r.unrecognized_ingredient_count>=0))throw Error('Recette Cookidoo invalide.');
  seen.add(r.id);
  const ingredients=r.ingredients.map(i=>{
   if(!i||!str(i.name,300)||typeof i.original_description!=='string'||i.original_description.length>2000||!(i.preparation===null||typeof i.preparation==='string'&&i.preparation.length<=2000)||!(i.quantity===null||finite(i.quantity))||!(i.unit===null||Object.hasOwn(units,i.unit))||!['parsed_needs_review','unresolved'].includes(i.quantity_status)||((i.quantity===null)!==(i.unit===null))||(i.quantity_status==='unresolved'&&i.quantity!==null))throw Error('Ingrédient Cookidoo invalide.');
   return {name:i.name,description:i.original_description,preparation:i.preparation,quantity:i.quantity,unit:i.unit,quantity_status:i.quantity_status};
  });
  return {id:r.id,title:r.title,servings:r.servings,ingredients,ingredient_status:r.ingredient_status,unrecognized:r.unrecognized_ingredient_count};
 });
 return {recipes,failures:p.failures.length};
}
export function mergeImports(previous,incoming){
 const rows=new Map(previous.map(r=>[r.id,r]));for(const r of incoming)rows.set(r.id,r);
 if(rows.size>300)throw Error('Limite locale de 300 recettes Cookidoo.');
 return [...rows.values()];
}
export function reviewRecipe(r,catalog){
 return r.ingredients.map(i=>({...i,match:matchIngredient(i,catalog)}));
}
export function cookidooLink(id){if(!/^r[0-9]{1,20}$/.test(id))throw Error('Identifiant invalide');return 'https://cookidoo.ca/recipes/recipe/fr-CA/'+id;}
