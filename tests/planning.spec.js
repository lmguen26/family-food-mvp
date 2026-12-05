import {test,expect} from '@playwright/test';
test('menus : trois options par jour, confirmation, validation des stocks et panier idempotent',async({page})=>{
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.goto('./');await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Menus',exact:true}).click();
 await expect(page.getByRole('button',{name:'Proposer des repas'})).toBeVisible();
 await page.getByLabel('Nombre de nouveaux repas').selectOption('3');
 await page.getByRole('button',{name:'Proposer des repas'}).click();
 await expect(page.getByRole('heading',{name:'Suggestions'})).toBeVisible();
 for(const day of ['Lundi','Mardi','Mercredi']){
  const select=page.getByLabel('Choix '+day);await expect(select.locator('option')).toHaveCount(5);await select.selectOption({index:1});
 }
 await page.getByRole('button',{name:'Confirmer les repas sélectionnés'}).click();
 await expect(page.getByRole('heading',{name:/Valider les ingrédients/})).toBeVisible();
 await page.getByRole('button',{name:'Générer la liste d’épicerie'}).click();
 await expect(page.getByRole('status')).toContainText('Valider chaque ingrédient');
 const checks=page.locator('.stock-review input[type=checkbox]');
 expect(await checks.count()).toBeGreaterThan(0);
 for(const c of await checks.all())await c.check();
 page.on('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Générer la liste d’épicerie'}).click();
 await expect(page.getByRole('heading',{name:'Liste d’épicerie'})).toBeVisible();
 const count=await page.getByRole('checkbox').count();expect(count).toBeGreaterThan(0);
 await expect(page.getByRole('button',{name:'Ouvrir le site de commande'})).toBeVisible();
 await page.getByRole('button',{name:'Menus',exact:true}).click();await page.getByRole('button',{name:'Générer la liste d’épicerie'}).click();
 await expect(page.getByRole('checkbox')).toHaveCount(count);
 await page.reload();await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByRole('checkbox')).toHaveCount(count);
});
