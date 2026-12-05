import {test,expect} from '@playwright/test';
test('mobile: search mock, cart, persistence, stocks and menus',async({page})=>{
 await page.route('https://epiceries.ca/api?**',route=>route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,data:{results:[{id:'abc',name:'Lait test',store:'maxi',price:4.99,size:'2 L'}],hasMore:false}})}));
 await page.goto('/');await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Rabais',exact:true}).click();
 await page.getByRole('searchbox').fill('lait');await page.getByRole('button',{name:'Rechercher',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Lait test'})).toBeVisible();
 await page.getByRole('button',{name:'Ajouter à l’épicerie'}).click();
 await expect(page.getByRole('status')).toHaveText('Enregistré sur cet appareil.');
 await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByText('Lait test',{exact:true})).toBeVisible();
 await page.reload();await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByText('Lait test',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Stocks',exact:true}).click();await page.getByLabel('Aliment').fill('Riz');await page.getByLabel('Quantité approximative').fill('2 kg');await page.getByRole('button',{name:'Ajouter au stock'}).click();await expect(page.getByRole('heading',{name:'Riz'})).toBeVisible();
 await page.getByRole('button',{name:'Menus',exact:true}).click();await page.getByLabel('Lundi',{exact:true}).fill('Porc effiloché');await page.getByRole('button',{name:'Enregistrer Lundi'}).click();await expect(page.getByRole('status')).toHaveText('Enregistré sur cet appareil.');
 await page.getByRole('button',{name:'Cuisine',exact:true}).click();await expect(page.getByRole('heading',{name:'Lundi · Porc effiloché'})).toBeVisible();await expect(page.getByRole('heading',{name:'Mijoteuse',exact:true})).toBeVisible();
});
test('API error does not invent prices',async({page})=>{await page.route('https://epiceries.ca/api?**',r=>r.fulfill({status:503}));await page.goto('/');await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();await page.getByRole('button',{name:'Rabais',exact:true}).click();await page.getByRole('button',{name:'Rechercher',exact:true}).click();await expect(page.getByRole('status')).toContainText('API indisponible');});
