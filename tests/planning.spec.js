import {test,expect} from '@playwright/test';
test('cinq onglets, trois choix par jour, menu et liste modifiable sans validation individuelle',async({page})=>{
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.goto('./');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();
 await expect(page.locator('#nav button')).toHaveCount(5);
 await page.getByRole('button',{name:'Proposer 3 repas par jour'}).click();
 for(const day of ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche']){
 const radios=page.locator('input[name="meal-'+day+'"]');await expect(radios).toHaveCount(4);await radios.first().check();
 }
 await page.getByRole('button',{name:'Confirmer le menu'}).click();
 await expect(page.getByLabel('Lundi',{exact:true})).not.toHaveValue('');
 page.on('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Préparer la liste d’épicerie'}).click();
 await expect(page.getByRole('heading',{name:'Liste d’épicerie'})).toBeVisible();
 const count=await page.getByRole('checkbox').count();expect(count).toBeGreaterThan(0);
 await expect(page.getByRole('button',{name:'Ouvrir le site de commande'})).toBeVisible();
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('button',{name:'Préparer la liste d’épicerie'}).click();await expect(page.getByRole('checkbox')).toHaveCount(count);
 await page.reload();await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByRole('checkbox')).toHaveCount(count);
});
