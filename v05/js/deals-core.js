// Requêtes culinaires ciblées. Les exclusions sont heuristiques, non une certification nutritionnelle.
export const GROUPS=[
 {id:'viandes',name:'Viandes et volailles',queries:[['Poitrines de poulet','poitrine de poulet','kg'],['Cuisses de poulet','cuisses de poulet','kg'],['Bœuf haché','boeuf haché','kg'],['Rôti de palette','palette de boeuf','kg'],['Filet de porc','filet de porc','kg'],['Épaule de porc','épaule de porc','kg'],['Porc haché','porc haché','kg']]},
 {id:'poissons',name:'Poissons et fruits de mer',queries:[['Saumon','saumon','kg'],['Crevettes','crevettes','kg'],['Morue','morue','kg'],['Truite','truite','kg'],['Tilapia','tilapia','kg']]},
 {id:'legumes',name:'Légumes',queries:[['Brocoli','brocoli','kg'],['Chou-fleur','chou-fleur','kg'],['Carottes','carottes','kg'],['Poivrons','poivrons','kg'],['Tomates','tomates','kg'],['Pommes de terre','pommes de terre','kg'],['Oignons','oignons','kg'],['Courgettes','courgettes','kg']]},
 {id:'fruits',name:'Fruits',queries:[['Pommes','pommes','kg'],['Bananes','bananes','kg'],['Fraises','fraises','kg'],['Bleuets','bleuets','kg'],['Oranges','oranges','kg'],['Raisins','raisins','kg'],['Mangues','mangues','kg']]},
 {id:'laitiers',name:'Fromages, œufs et laitages',queries:[['Cheddar','cheddar','kg'],['Mozzarella','mozzarella','kg'],['Fromage feta','feta','kg'],['Yogourt grec nature','yogourt grec nature','kg'],['Œufs','oeufs','unité'],['Lait','lait','L']]},
 {id:'vegetal',name:'Protéines végétales et bases',queries:[['Tofu nature','tofu nature','kg'],['Lentilles','lentilles','kg'],['Pois chiches','pois chiches','kg'],['Haricots noirs','haricots noirs','kg'],['Edamames','edamame','kg']]}
];
export const SOURCE='https://epiceries.ca/api';
export const TTL=24*60*60*1000;
export const STORES={maxi:'Maxi',superc:'Super C',iga:'IGA',metro:'Metro',provigo:'Provigo',walmart:'Walmart'};
export const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const excluded=/\b(sauce|soupes?|creme|jus|boisson|chips|pates|pizza|croquettes?|pan[ée]s?|nuggets?|sandwich|salade preparee|marin[ée]s?|assaisonne|fume|fumee|saucisse|charcuterie|bacon|jambon|bouillon|dessert|biscuits?|barres?|bonbons?|confiture|compote|puree|trempette|tartinade|repas|surgeles prepares|aromatise|saveur|poudre|melange|crackers|croustilles)\b/;
export function eligible(name,query){
 const n=norm(name),q=norm(query);
 if(excluded.test(n)||/\b(chiens?|chats?|animaux|animal|nourriture|friandises?|panee?s?|marinee?s?|assaisonnee?s?|lasagnes?|alfredo|penne|macaronis?|perogies?|pierogis?|chocolat|cereales?|restaurant|tartes?|muffins?|gateaux?|pesto|crepe?s?|choco|chocolatee?s?|nectar|cocktail|boeuf jerky|a cote)\b/.test(n))return false;
 if(['pommes de terre','oignons','brocoli','carottes','poivrons','tomates','chou fleur','courgettes'].includes(q)&&/\b(rotis?|roties?|gratin|gratine)\b/.test(n))return false;
 if(q==='filet de porc'&&/\b(erable|pomme|moutarde|bbq|barbecue)\b/.test(n))return false;
 if(q==='lentilles'&&/\b(vertes?|brunes?|noires?|conserve)\b/.test(n))return false;
 if(q==='pommes'&&/\b(terre|jus|croustade)\b/.test(n))return false;
 if(q==='pommes'&&/\bpommes? de terre\b/.test(n))return false;
 if(q==='lait'&&/\b(chocolat|amande|soya|coco|avoine|condense|evapore)\b/.test(n))return false;
 if(q==='cheddar'||q==='mozzarella'||q==='feta')return n.includes(q)&&!n.includes('fromage fondu');
 const words=q.split(' ').filter(w=>w.length>2&&!['de','des','du'].includes(w));
 return words.every(w=>{const stem=w.endsWith('s')?w.slice(0,-1):w;return n.split(' ').some(v=>v.startsWith(stem));});
}
export function unitPrice(p){
 const u=p?.unitPrice,v=u?.value;
 if(typeof v!=='number'||!Number.isFinite(v)||v<0)return null;
 const unit=norm(u.unit).replaceAll(' ','');
 if(unit==='100g')return {value:v*10,unit:'kg'};
 if(unit==='100ml')return {value:v*10,unit:'L'};
 if(unit==='unite')return {value:v,unit:'unité'};
 return null;
}
const good=p=>p&&typeof p.id==='string'&&p.id&&typeof p.name==='string'&&p.name&&Object.prototype.hasOwnProperty.call(STORES,p.store)&&typeof p.price==='number'&&Number.isFinite(p.price)&&p.price>=0;
export function candidates(rows,query,wanted){
 const all=rows.filter(p=>good(p)&&p.discounted===true&&eligible(p.name,query));
 let valid=all.filter(p=>unitPrice(p)?.unit===wanted);
 if(!valid.length){const measured=all.filter(p=>unitPrice(p));const units=new Set(measured.map(p=>unitPrice(p).unit));if(units.size===1)valid=measured;}
 // Prix comparables seulement dans une requête ciblée; sinon résultat non classé.
 valid.sort((a,b)=>unitPrice(a).value-unitPrice(b).value||a.name.localeCompare(b.name,'fr'));
 return {selected:valid[0]||all[0]||null,matched:all.length,ranked:valid.length>0};
}
export function compare(prices,best){
 const u=unitPrice(best);
 const rows=(Array.isArray(prices)?prices:[]).filter(p=>p&&Object.prototype.hasOwnProperty.call(STORES,p.store)&&typeof p.price==='number'&&Number.isFinite(p.price)&&p.price>=0).map(p=>({store:p.store,price:p.price,size:p.size||'',unit:unitPrice(p),discounted:p.discounted===true,date:p.date||'',link:p.link||''}));
 const maxi=rows.find(p=>p.store==='maxi');
 const current=rows.find(p=>p.store===best.store);
 const comparable=!!(u&&maxi?.unit?.unit===u.unit&&current?.unit?.unit===u.unit&&maxi.unit.value>0&&maxi.date&&current.date&&Number.isFinite(Date.parse(maxi.date))&&Number.isFinite(Date.parse(current.date))&&Math.abs(Date.parse(maxi.date)-Date.parse(current.date))<=7*86400000);
 const delta=comparable?maxi.unit.value-current.unit.value:null;
 return {rows,maxiDelta:delta,maxiPercent:comparable?100*delta/maxi.unit.value:null,unit:u?.unit||null};
}
export function historyStats(rows,current,store){
 const u=unitPrice(current);if(!u)return null;
 const byDay=new Map();
 for(const r of rows||[]){const v=unitPrice(r),day=String(r.date||'').slice(0,10);if(r.store===store&&v?.unit===u.unit&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Date.parse(day)<Date.parse(String(current.updated||'').slice(0,10)))byDay.set(day,v.value);}
 const a=[...byDay.values()].sort((a,b)=>a-b);if(a.length<5)return null;
 const m=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;if(m<=0)return null;
 return {count:a.length,median:m,min:a[0],percent:100*(m-u.value)/m,unit:u.unit};
}
