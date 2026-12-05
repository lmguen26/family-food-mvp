import {mkdir,writeFile,rename} from 'node:fs/promises';
import {buildWeekly} from '../js/weekly.js';
import {SOURCE} from '../js/deals-core.js';
let last=0,count=0;
async function request(params){
 await new Promise(r=>setTimeout(r,Math.max(0,1000-(Date.now()-last))));
 last=Date.now();count++;
 const res=await fetch(SOURCE+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
 if(!res.ok)throw new Error('API HTTP '+res.status);
 const p=await res.json();if(p?.ok!==true||!p.data)throw new Error('Réponse API invalide');
 return p.data;
}
const data=await buildWeekly(request,{progress:console.log});
await mkdir('data',{recursive:true});
await writeFile('data/weekly-deals.json.tmp',JSON.stringify(data,null,2)+'\n');
await rename('data/weekly-deals.json.tmp','data/weekly-deals.json');
console.log(JSON.stringify({requests:count,generatedAt:data.generatedAt,groups:data.groups.map(g=>({id:g.id,items:g.items.length,errors:g.errors.length,truncated:g.truncated})),total:data.groups.reduce((n,g)=>n+g.items.length,0)}));
