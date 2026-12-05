import {test,expect} from '@playwright/test';
test('aubaines : présélection, comparaison Maxi, cache persistant et ajout à la liste',async({page})=>{
 const p={id:'abc123',name:'Poitrines de poulet fraîches',store:'iga',price:8,size:'1 kg',unitPrice:{value:.8,unit:'100 g'},discounted:true,updated:'2026-12-05T00:00:00Z'};
 let requests=0;
 await page.route('https://epiceries.ca/api?**',async route=>{
  requests++;const q=new URL(route.request().url()).searchParams;let data;
  if(q.get('endpoint')==='search')data={results:q.get('q')==='poitrine de poulet'?[p]:[],hasMore:false};
  else if(q.get('endpoint')==='product')data={...p,prices:[{...p,date:'2026-12-05'},{...p,store:'maxi',price:10,unitPrice:{value:1,unit:'100 g'},date:'2026-12-05'}]};
  else data={history:[1,2,3,4,5].map(i=>({...p,date:'2026-11-0'+i,unitPrice:{value:1,unit:'100 g'}}))};
  await route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,data})});
 });
 await page.goto('./');await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Aubaines',exact:true}).click();
 await page.getByRole('button',{name:'Actualiser cette famille',exact:true}).click();
 await expect(page.getByRole('heading',{name:p.name})).toBeVisible({timeout:25000});
 await expect(page.getByText(/Écart vs Maxi/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Actualiser cette famille',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Analyser l’historique'}).click();
 await expect(page.getByText(/médiane/)).toBeVisible();
 await page.getByRole('button',{name:'Ajouter à l’épicerie'}).click();
 await page.getByRole('button',{name:'Épicerie',exact:true}).click();
 await expect(page.getByText(p.name,{exact:true})).toBeVisible();
 const count=requests;
 await page.reload();await expect(page.getByRole('heading',{name:'Cette semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Aubaines',exact:true}).click();
 await expect(page.getByRole('heading',{name:p.name})).toBeVisible();
 expect(requests).toBe(count);
});
