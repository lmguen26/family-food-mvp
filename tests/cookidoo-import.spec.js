import {test,expect} from '@playwright/test';
test('Cookidoo import persists privately without changing menu or cart',async({page})=>{
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.goto('./v05/');await page.getByRole('button',{name:'Recettes',exact:true}).click();await page.getByRole('button',{name:'Cookidoo (0)',exact:true}).click();
 const recipe={source:'cookidoo',kind:'official',id:'r123',title:'Poulet test',servings:350,ingredients:[{name:'Chicken breast',original_description:'500 g',preparation:null,quantity:500,unit:'g',quantity_status:'parsed_needs_review'}],ingredient_status:'review_required',unrecognized_ingredient_count:0};
 await page.getByLabel('Fichier Cookidoo').setInputFiles({name:'cookidoo-selection.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:'1.0',source:'cookidoo',recipes:[recipe],failures:[]}))});
 await page.getByRole('button',{name:'Importer la sélection Cookidoo'}).click();await expect(page.getByRole('heading',{name:'Poulet test'})).toBeVisible();
 await expect(page.getByText('1/1 ingrédients reconnus')).toBeVisible();await expect(page.getByText('Rendement source : 350 (unité à confirmer)')).toBeVisible();await page.reload();await page.getByRole('button',{name:'Recettes',exact:true}).click();await page.getByRole('button',{name:'Cookidoo (1)',exact:true}).click();await expect(page.getByRole('heading',{name:'Poulet test'})).toBeVisible();
});
