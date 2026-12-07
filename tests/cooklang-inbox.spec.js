import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test('Cooklang import, duplicate, persistence and original download',async({page})=>{
 await page.route('**/data/weekly-deals.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.goto('./v05/');await page.getByRole('button',{name:'Recettes',exact:true}).click();await page.getByRole('button',{name:'Cooklang (0)',exact:true}).click();
 const bytes=Buffer.from('\uFEFF>> title: Soupe test\r\n\r\nAjouter @carotte{100%g} dans #Thermomix{}.\r\nCuire ~{10%min}.\r\n');
 const upload=async()=>{await page.getByLabel('Fichiers Cooklang').setInputFiles({name:'soupe.cook',mimeType:'text/plain',buffer:bytes});await page.getByRole('button',{name:'Importer les fichiers Cooklang'}).click();};
 await upload();await expect(page.getByRole('heading',{name:'Soupe test'})).toBeVisible();
 await upload();await expect(page.getByRole('status')).toContainText('1 doublon(s)');
 await page.reload();await page.getByRole('button',{name:'Recettes',exact:true}).click();await page.getByRole('button',{name:'Cooklang (1)',exact:true}).click();
 await page.getByText('Aperçu et avertissements',{exact:true}).click();await expect(page.getByText('carotte · 100%g',{exact:true})).toBeVisible();
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'Exporter le fichier .cook'}).click();const download=await event;assertBytes(await readFile(await download.path()),bytes);
});
function assertBytes(actual,expected){expect(actual.equals(expected)).toBe(true);}
