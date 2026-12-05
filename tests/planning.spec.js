import {test,expect} from '@playwright/test';
test('menus : proposition, application, besoins et panier idempotent',async({page})=>{
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.goto('./');await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Menus',exact:true}).click();
 await expect(page.getByRole('button',{name:'Proposer des repas'})).toBeVisible();
 await page.getByLabel('Nombre de nouveaux repas').selectOption('3');
 await page.getByRole('button',{name:'Proposer des repas'}).click();
 await expect(page.getByRole('heading',{name:'Suggestions'})).toBeVisible();
 await page.getByRole('button',{name:'Appliquer les suggestions'}).click();
 await expect(page.getByRole('heading',{name:/Besoins consolidés/})).toBeVisible();
 page.on('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Générer la liste d’épicerie'}).click();
 await expect(page.getByRole('heading',{name:'Liste d’épicerie'})).toBeVisible();
 const count=await page.getByRole('checkbox').count();expect(count).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Menus',exact:true}).click();await page.getByRole('button',{name:'Générer la liste d’épicerie'}).click();
 await expect(page.getByRole('checkbox')).toHaveCount(count);
 await page.reload();await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByRole('checkbox')).toHaveCount(count);
});
