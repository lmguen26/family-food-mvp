// Lots d'achat et réception réelle au congélateur. Aucune conversion de paquets en poids.
const positiveInt=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max;
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=300;
export function validBulk(x){return !!x&&Object.keys(x).length===6&&text(x.productId)&&positiveInt(x.packages,99)&&['maxi','iga','superc','metro','provigo','walmart'].includes(x.store)&&typeof x.price==='number'&&Number.isFinite(x.price)&&x.price>=0&&typeof x.updated==='string'&&x.updated.length<=100&&typeof x.size==='string'&&x.size.length<=300;}
export function validFrozen(x){return !!x&&Object.keys(x).length===3&&positiveInt(x.bags,200)&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date))&&text(x.sourceCartId);}
export function packageText(n){return n+' paquet'+(n===1?'':'s');}
export function addBulk(cart,p,packages,uid){
 const bulk={productId:p.id,packages,store:p.store,price:p.price,updated:p.updated||'',size:p.size||''};
 if(!text(p.name)||!validBulk(bulk))throw Error('Produit ou nombre de paquets invalide (1–99).');
 const existing=cart.find(x=>!x.done&&x.bulk?.productId===p.id&&x.bulk.store===p.store);
 if(existing){existing.bulk=bulk;existing.qty=packageText(packages);return;}
 if(cart.some(x=>!x.done&&!x.bulk&&x.name.trim().toLowerCase()===p.name.trim().toLowerCase()))throw Error('Ce produit est déjà dans la liste. Retirer la ligne simple avant de créer un lot.');
 cart.push({id:uid(),name:p.name,qty:packageText(packages),done:false,bulk});
}
export function changePackages(row,n){if(!row.bulk||row.done||!positiveInt(n,99))throw Error('Nombre de paquets invalide (1–99).');row.bulk.packages=n;row.qty=packageText(n);}
export function receiveBulk(state,id,{name,grams,bags,date},uid){
 const row=state.cart.find(x=>x.id===id);
 if(!row?.bulk||row.done||state.stocks.some(s=>s.frozen?.sourceCartId===id))throw Error('Lot déjà réceptionné ou inexistant.');
 if(!text(name)||!Number.isFinite(grams)||grams<=0||grams>1000000||!positiveInt(bags,200)||!validFrozen({bags,date,sourceCartId:id}))throw Error('Vérifier le poids réellement congelé, le nombre de sacs et la date.');
 state.stocks.push({id:uid(),name:name.trim(),qty:grams+' g',place:'Congélateur',frozen:{bags,date,sourceCartId:id}});
 row.done=true;
}
