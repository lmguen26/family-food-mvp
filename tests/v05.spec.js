import {test,expect} from '@playwright/test';
test('V0.5.1 menu automatique, alternatives, confirmation et persistance',async({page})=>{
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.goto('./v05/');await page.getByRole('button',{name:'Ancien menu hebdomadaire et export Siri'}).click();await expect(page.locator('.meal-card')).toHaveCount(3);
 await expect(page.locator('.meal-card[aria-pressed=true]')).toHaveCount(1);
 await page.getByRole('button',{name:'Lundi',exact:true}).click();
 const alternative=await page.locator('.meal-card').nth(1).locator('strong').textContent();
 await page.locator('.meal-card').nth(1).click();
 await expect(page.locator('.meal-card[aria-pressed=true] strong')).toHaveText(alternative);
 await page.getByRole('button',{name:'Confirmer le menu'}).click();
 await expect(page.getByRole('button',{name:'Menu confirmé',exact:true})).toBeVisible();
 page.on('dialog',d=>d.accept());await page.getByRole('button',{name:'Préparer la liste d’épicerie'}).click();
 await expect(page.getByRole('heading',{name:'Liste d’épicerie'})).toBeVisible();expect(await page.getByRole('checkbox').count()).toBeGreaterThan(0);
 await page.reload();await page.getByRole('button',{name:'Ancien menu hebdomadaire et export Siri'}).click();await page.getByRole('button',{name:'Lundi',exact:true}).click();await expect(page.locator('.meal-card[aria-pressed=true] strong')).toHaveText(alternative);
 await page.getByRole('button',{name:'Recettes',exact:true}).click();await expect(page.locator('.recipe-card')).toHaveCount(35);
 await page.getByRole('button',{name:'Inventaire',exact:true}).click();await page.getByText('+ Ajouter un aliment',{exact:true}).click();await page.getByLabel('Aliment').fill('Riz');await page.getByLabel('Quantité approximative').fill('2 kg');await page.getByRole('button',{name:'Ajouter au stock'}).click();await expect(page.getByRole('heading',{name:'Riz'})).toBeVisible();
 await page.goto('./v04/');await expect(page.getByLabel('Lundi',{exact:true})).toHaveValue('');
});
