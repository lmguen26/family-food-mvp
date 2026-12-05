import {test,expect} from '@playwright/test';
test('mobile: search mock, cart, persistence, stocks and menus',async({page})=>{
 await page.route('https://epiceries.ca/api?**',route=>route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,data:{results:[{id:'abc',name:'Lait test',store:'maxi',price:4.99,size:'2 L'}],hasMore:false}})}));
 await page.goto('./');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Aubaines',exact:true}).click();await page.getByRole('button',{name:'Recherche libre',exact:true}).click();
 await page.getByRole('searchbox').fill('lait');await page.getByRole('button',{name:'Rechercher',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Lait test'})).toBeVisible();
 await page.getByRole('button',{name:'Ajouter à l’épicerie'}).click();
 await expect(page.getByRole('status')).toHaveText('Enregistré sur cet appareil.');
 await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByText('Lait test',{exact:true})).toBeVisible();
 await page.reload();await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();await page.getByRole('button',{name:'Épicerie',exact:true}).click();await expect(page.getByText('Lait test',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Inventaire',exact:true}).click();await page.getByLabel('Aliment').fill('Riz');await page.getByLabel('Quantité approximative').fill('2 kg');await page.getByRole('button',{name:'Ajouter au stock'}).click();await expect(page.getByRole('heading',{name:'Riz'})).toBeVisible();
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByLabel('Lundi',{exact:true}).selectOption('Porc effiloché');await expect(page.getByRole('status')).toHaveText('Enregistré sur cet appareil.');
 await page.reload();await expect(page.getByLabel('Lundi',{exact:true})).toHaveValue('Porc effiloché');
});
test('API error does not invent prices',async({page})=>{await page.route('https://epiceries.ca/api?**',r=>r.fulfill({status:503}));await page.goto('./');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();await page.getByRole('button',{name:'Aubaines',exact:true}).click();await page.getByRole('button',{name:'Recherche libre',exact:true}).click();await page.getByRole('button',{name:'Rechercher',exact:true}).click();await expect(page.getByRole('status')).toContainText('API indisponible');});

test('stockage indisponible : interface et export accessibles',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{get(){throw new Error('stockage bloqué');}});});
 await page.goto('./');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();await expect(page.getByText(/Mode temporaire : stockage inaccessible/)).toBeVisible();
 await page.getByRole('button',{name:'Épicerie',exact:true}).click();await page.getByLabel('Produit',{exact:true}).fill('Pomme');await page.getByRole('button',{name:'Ajouter',exact:true}).click();await expect(page.getByText('Pomme',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Paramètres et sauvegarde',exact:true}).click();await expect(page.getByRole('button',{name:'Exporter JSON'})).toBeVisible();
});
test('diagnostic statique et démarrage sous sous-répertoire',async({page})=>{
 await page.goto('./diagnostic.html');await expect(page.getByText(/JavaScript : OK/)).toBeVisible();
 await page.goto('./?v=011');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Recettes',exact:true}).click();await expect(page.getByRole('heading',{name:'Dahl de lentilles'})).toBeVisible();await page.getByRole('button',{name:'Afficher la recette'}).first().click();await expect(page.locator('pre')).toContainText('@lentilles corail');
});
