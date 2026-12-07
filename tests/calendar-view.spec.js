import {test,expect} from '@playwright/test';
test('calendar-first, no automatic deals, selection and locks persist',async({page})=>{
 const deals=[];await page.route('**/data/weekly-deals.json',r=>{deals.push(r.request().url());return r.fulfill({contentType:'application/json',body:'{}'});});await page.goto('./v05/');
 await expect(page.getByRole('heading',{name:'Calendrier des repas'})).toBeVisible();await expect(page.locator('.calendar-day')).toHaveCount(7);await expect(page.locator('#nav').getByRole('button',{name:'Aubaines'})).toHaveCount(0);
 await page.getByRole('button',{name:'Recettes',exact:true}).click();await expect(page.locator('.recipe-card')).toHaveCount(35);await page.locator('.recipe-card').first().getByRole('button',{name:'+ Sélectionner',exact:true}).click();
 await page.getByRole('button',{name:'Sélection',exact:true}).click();await expect(page.locator('.selection-card')).toHaveCount(1);const title=await page.locator('.selection-card h3').textContent();
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.locator('.calendar-editor .meal-card').first().click();await expect(page.locator('.calendar-day[aria-pressed=true] strong')).toHaveText(title);
 await page.getByRole('button',{name:'Verrouiller',exact:true}).click();await expect(page.getByRole('button',{name:'Déverrouiller',exact:true})).toBeVisible();await expect(page.locator('.calendar-editor .meal-card')).toHaveCount(0);
 await page.getByRole('button',{name:'Semaine suivante',exact:true}).click();await expect(page.locator('.calendar-day')).toHaveCount(7);
 await page.reload();await expect(page.locator('.calendar-day[aria-pressed=true] strong')).toHaveText(title);await expect(page.getByRole('button',{name:'Déverrouiller',exact:true})).toBeVisible();expect(deals).toEqual([]);
});
