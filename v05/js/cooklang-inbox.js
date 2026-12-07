// Source-preserving Cooklang inbox. Preview scanner only, never used for shopping or scaling.
export const MAX_FILE=256*1024, MAX_FILES=300, MAX_TOTAL=8*1024*1024;
export function inspectCooklang(filename,source){
 if(typeof filename!=='string'||filename.length>255||!/^([^/\\\u0000-\u001f]+)\.cook$/i.test(filename))throw Error('Nom .cook invalide.');
 if(typeof source!=='string'||!source.trim()||source.includes('\u0000')||new TextEncoder().encode(source).length>MAX_FILE)throw Error('Document Cooklang vide, binaire ou trop volumineux.');
 const warnings=new Set(['Aperçu limité : validation complète par le parseur officiel encore requise.']);
 let body=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),title=filename.replace(/\.cook$/i,''),metadata=[];
 if(body.startsWith('---\n')){
  const end=body.indexOf('\n---',4);
  if(end<0)warnings.add('Bloc YAML non fermé.');
  else{const meta=body.slice(4,end);metadata.push({format:'yaml',text:meta});const m=meta.match(/^title:[ \t]*(.+)$/m);if(m)title=m[1].trim().replace(/^(['"])(.*)\1$/,'$2');body=body.slice(end+4).replace(/^\n/,'');}
 }
 body=body.replace(/^>>\s*([^:\n]+):[ \t]*(.*)$/gm,(_,key,value)=>{metadata.push({format:'legacy',key:key.trim(),value});if(key.trim().toLowerCase()==='title'&&value.trim())title=value.trim();return '';});
 // Comments removed for preview only; original remains byte-preserving.
 body=body.replace(/\[-[\s\S]*?-\]/g,' ').replace(/--[^\n]*/g,'');
 if(body.includes('[-'))warnings.add('Commentaire possiblement non fermé.');
 const ingredients=[],equipment=[],timers=[],steps=[];
 let section=null;
 for(const line of body.split('\n')){
  const text=line.trim();if(!text)continue;
  if(/^=+/.test(text)){section=text.replace(/^=+\s*|\s*=+$/g,'');continue;}
  const step={section,text};steps.push(step);
  // Deliberately recognize a documented subset; preserve every occurrence and raw quantity.
  const tokens=/([@#~])(\??)([^@#~{}\n]*?)\{([^{}\n]*)\}|([@#])(\??)([\p{L}\p{N}_'-]+)/gu;
  for(const m of text.matchAll(tokens)){
   const sigil=m[1]||m[5],optional=(m[2]||m[6])==='?',name=(m[3]??m[7]??'').trim(),raw=m[4]??null;
   if(sigil!=='~'&&!name){warnings.add('Marqueur sans nom.');continue;}
   const split=raw===null?[]:raw.split('%'),quantity=split[0]?.trim()||null,unit=split.length===2?split[1].trim()||null:null;
   if(split.length>2)warnings.add('Quantité complexe à vérifier.');
   const entry={name,optional,raw,quantity,unit,step:steps.length};
   if(sigil==='@'){entry.reference=name.startsWith('./')||name.startsWith('../');ingredients.push(entry);if(entry.reference)warnings.add('Sous-recette : référence conservée, non résolue.');if(quantity===null)warnings.add('Quantité d’ingrédient non précisée.');}
   else if(sigil==='#')equipment.push(entry);
   else timers.push(entry);
  }
  const rest=text.replace(tokens,'');if(/[@#~{}]/.test(rest))warnings.add('Marqueur ou extension non reconnu dans une étape.');
 }
 if(!ingredients.length)warnings.add('Aucun ingrédient reconnu dans l’aperçu.');
 if(!steps.length)warnings.add('Aucune étape reconnue.');
 if(!title.trim())title=filename;
 return {title:title.slice(0,255),metadata,ingredients,equipment,timers,steps,warnings:[...warnings],status:'review_required'};
}
export async function makeCooklang(filename,bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length>MAX_FILE)throw Error('Fichier trop volumineux.');
 let source;try{source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{throw Error('Encodage UTF-8 requis.');}
 const preview=inspectCooklang(filename,source);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 return {id:hash,filename,source,bytes:bytes.slice(),preview,imported_at:new Date().toISOString()};
}
export function mergeCooklang(previous,incoming){
 const byId=new Map(previous.map(r=>[r.id,r]));let added=0,duplicates=0;
 for(const r of incoming){if(byId.has(r.id)){duplicates++;continue;}byId.set(r.id,r);added++;}
 const rows=[...byId.values()];
 if(rows.length>MAX_FILES||rows.reduce((sum,r)=>sum+r.bytes.length,0)>MAX_TOTAL)throw Error('Limite du catalogue Cooklang atteinte.');
 return {rows,added,duplicates};
}
