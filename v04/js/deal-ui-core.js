// Indicateur maison fondé sur la médiane des relevés unitaires comparables.
export function dealGrade(history,fresh=true){
 if(!fresh)return {score:null,label:'Relevé ancien',tone:'old'};
 if(!history||!Number.isFinite(history.percent)||!Number.isInteger(history.count)||history.count<5)return {score:null,label:'Historique insuffisant',tone:'unknown'};
 const p=history.percent,score=p>=20?3:p>=10?2:p>0?1:0;
 return {score,label:['Peu avantageux','Rabais modeste','Bon rabais','Excellent rabais'][score],tone:['low','modest','good','excellent'][score]};
}
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function inCart(cart,p){return cart.some(x=>!x.done&&(x.id==='offer:'+p.id||norm(x.name)===norm(p.name)));}
export function addOffer(cart,p,uid){
 if(typeof p?.name!=='string'||!p.name.trim()||p.name.trim().length>300)throw Error('Nom de produit invalide.');
 if(inCart(cart,p))return cart;
 // Identifiant local distinct pour permettre un nouvel achat après une ligne cochée.
 return [...cart,{id:uid(),name:p.name.trim(),qty:'1',done:false}];
}
