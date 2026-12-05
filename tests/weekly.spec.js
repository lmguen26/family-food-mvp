import {test,expect} from '@playwright/test';
import {buildWeekly} from '../js/weekly.js';
test('weekly file loads without direct price requests',async({page})=>{
 const now=new Date();
 const p={id:'weekly1',name:'Poitrines de poulet fraîches',store:'iga',price:8,size:'1 kg',discounted:true,updated:now.toISOString(),unitPrice:{value:.8,unit:'100 g'}};
 const snapshot=await buildWeekly(async q=>q.endpoint==='search'?{results:q.q==='poitrine de poulet'?[p]:[],hasMore:false}:q.endpoint==='product'?{id:p.id,prices:[{...p,date:now.toISOString()}]}:{history:[]},{now});
 let apiCalls=0;
 await page.route('https://epiceries.ca/api?**',r=>{apiCalls++;return r.abort();});
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(snapshot)}));
 await page.goto('./');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Aubaines',exact:true}).click();
 await expect(page.getByRole('heading',{name:p.name})).toBeVisible();
 await expect(page.getByText(/Instantané hebdomadaire du/)).toBeVisible();
 await expect(page.getByText(/Précalcul hebdomadaire/)).toBeVisible();
 expect(apiCalls).toBe(0);
});

test('un relevé ancien reste ajoutable sans être présenté comme un prix actuel',async({page})=>{
 const old=new Date(Date.now()-30*86400000),p={id:'old1',name:'Poitrines de poulet fraîches',store:'iga',price:8,size:'1 kg',discounted:true,updated:old.toISOString(),unitPrice:{value:.8,unit:'100 g'}};
 const snapshot=await buildWeekly(async q=>q.endpoint==='search'?{results:q.q==='poitrine de poulet'?[p]:[],hasMore:false}:q.endpoint==='product'?{id:p.id,prices:[]}:{history:[]});
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(snapshot)}));
 await page.goto('./');await expect(page.getByRole('heading',{name:'Menu de la semaine'})).toBeVisible();
 await page.getByRole('button',{name:'Aubaines',exact:true}).click();
 await expect(page.getByText(/Prix ancien non confirmé/)).toBeVisible();
 await expect(page.locator('.deal-grade')).toHaveText('—');
 await page.getByRole('button',{name:'Ajouter à l’épicerie'}).click();
 await expect(page.getByRole('button',{name:'✓ Dans la liste'})).toBeDisabled();
 await page.getByRole('button',{name:'Voir l’épicerie'}).click();
 await expect(page.getByText(p.name,{exact:true})).toHaveCount(1);
});
