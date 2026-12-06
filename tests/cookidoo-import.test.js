import test from 'node:test';
import assert from 'node:assert/strict';
import {validateImport,mergeImports,matchIngredient,cookidooLink,safeCookidooUrl,recipeKey} from '../v05/js/cookidoo-import.js';
const ingredient={name:'Chicken breast',original_description:'0.5 kg',preparation:null,quantity:.5,unit:'kg',quantity_status:'parsed_needs_review'};
const r={source:'cookidoo',kind:'official',id:'r123',title:'Test',servings:4,ingredients:[ingredient],ingredient_status:'review_required',unrecognized_ingredient_count:0};
const payload={version:'1.0',source:'cookidoo',recipes:[r],failures:[]};
const catalog={ingredients:[{id:'poulet',name:'Poitrines de poulet',unit:'g'},{id:'oignon',name:'Oignon',unit:'unité'}]};
test('strict import and idempotent merge',()=>{const d=validateImport(payload);assert.equal(mergeImports(d.recipes,d.recipes).length,1);assert.throws(()=>validateImport({...payload,recipes:[r,r]}));assert.throws(()=>validateImport({...payload,recipes:[{...r,id:'javascript:bad'}]}));});
test('conservative bilingual mapping and unit conversion',()=>{assert.equal(matchIngredient(ingredient,catalog).qty,500);assert.equal(matchIngredient({...ingredient,name:'poulet'},catalog).status,'unmatched');assert.equal(matchIngredient({...ingredient,name:'cebolla'},catalog).status,'unit_mismatch');assert.equal(matchIngredient({...ingredient,quantity:null,unit:null},catalog).status,'quantity_unknown');});
test('reject invalid quantity and link',()=>{assert.throws(()=>validateImport({...payload,recipes:[{...r,ingredients:[{...ingredient,quantity:-1}]}]}));assert.throws(()=>cookidooLink('javascript:bad'));assert.equal(cookidooLink('r123'),'https://cookidoo.ca/recipes/recipe/fr-CA/r123');});

test('legacy yield 350 is never interpreted as portions',()=>{const d=validateImport({...payload,recipes:[{...r,servings:350}]});assert.equal(d.recipes[0].yield_value,350);assert.equal(d.recipes[0].servings,null);});
test('v1.1 source identity and ranges',()=>{const row={...ingredient,source_id:'com.vorwerk.ingredients.Ingredient-rpf-55',name:'eggs',quantity:2,quantity_max:3,unit:'unité'};const result=validateImport({...payload,version:'1.1',recipes:[{...r,servings:null,yield_value:350,yield_unit:null,ingredients:[row]}]});const i=result.recipes[0].ingredients[0];assert.equal(i.source_id,row.source_id);const match=matchIngredient(i,{ingredients:[{id:'oeuf',name:'Œufs',unit:'unité'}]});assert.equal(match.qty,2);assert.equal(match.qty_max,3);assert.throws(()=>validateImport({...payload,version:'1.1',recipes:[{...r,servings:null,yield_value:350,yield_unit:null,ingredients:[{...row,quantity_max:1}]}]}));});

test('mixed export 1.3 preserves kind, safe image and recipe identity',()=>{
 const official={...r,servings:null,yield_value:4,yield_unit:null,image:'https://assets.tmecosys.com/test.jpg',url:'https://cookidoo.ca/recipes/recipe/fr-CA/r123',ingredients:[{...ingredient,quantity_max:null}]};
 const created={...official,kind:'created',id:'r123',image:'https://evil.example/test.jpg',url:'javascript:alert(1)'};
 const rows=validateImport({...payload,version:'1.3',recipes:[official,created]}).recipes;
 assert.equal(rows.length,2);assert.equal(rows[0].image,official.image);assert.equal(rows[1].image,null);assert.equal(rows[1].url,null);assert.equal(mergeImports(rows,rows).length,2);assert.notEqual(recipeKey(rows[0]),recipeKey(rows[1]));
 assert.equal(safeCookidooUrl('https://tmecosys.com.evil.example/x',true),null);
});
test('mixed legacy 1.2 import',()=>{const created={...r,kind:'created',id:'LOCAL_TEST',servings:null,yield_value:4,yield_unit:null,ingredients:[{...ingredient,quantity_max:null}]};assert.equal(validateImport({...payload,version:'1.2',recipes:[created]}).recipes[0].kind,'created');});
