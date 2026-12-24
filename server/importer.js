// Importação de produtos de marketplaces (Fase 0: planilha/CSV/manual).
// Sem scraping: os dados vêm de exportação do próprio vendedor ou de
// cadastro manual. A sincronização via API oficial entra depois, reusando
// o mesmo formato normalizado daqui.
import {slugify,text} from './http.js';

export const IMPORT_SOURCES=['mercadolivre','shopee','csv'];

export function parsePriceBR(value){
 if(typeof value==='number')return Number.isFinite(value)&&value>=0?value:0;
 const raw=String(value??'').replace(/R\$\s*/i,'').trim().replace(/\s/g,'');
 if(!raw)return 0;
 const normalized=raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw;
 const n=Number(normalized);
 return Number.isFinite(n)&&n>=0?n:0;
}

// Extrai o ID externo de uma URL/ID colado pelo vendedor, sem buscar a página.
export function extractExternalId(source,value){
 const raw=String(value??'').trim();
 if(!raw)return '';
 if(source==='mercadolivre'){
  const match=raw.toUpperCase().match(/MLB-?(\d{6,})/);
  return match?'MLB'+match[1]:'';
 }
 if(source==='shopee'){
  // URLs da Shopee costumam terminar em -i.<shop_id>.<item_id>
  const match=raw.match(/-i\.(\d+)\.(\d+)/)||raw.match(/\/product\/(\d+)\/(\d+)/);
  if(match)return match[2];
  return /^\d{5,}$/.test(raw)?raw:'';
 }
 return text(raw,80);
}

const isHttpUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'||u.protocol==='http:'}catch{return false}};

export function normalizeImportItem(raw,source){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Object.assign(new Error('Item de importação inválido'),{status:400});
 const externalUrl=isHttpUrl(raw.externalUrl||raw.url||'')?text(raw.externalUrl||raw.url,1000):'';
 const externalId=extractExternalId(source,raw.externalId||raw.id||externalUrl)||text(raw.externalId||raw.id,80);
 const sku=text(raw.sku,80);
 const name=text(raw.name||raw.title,140);
 if(!name&&!externalId&&!sku)throw Object.assign(new Error('Item sem nome, ID externo ou SKU'),{status:400});
 const images=(Array.isArray(raw.images)?raw.images:String(raw.image||raw.images||'').split(/[\n|]/))
  .map(x=>text(x,1000)).filter(x=>isHttpUrl(x)||/^\/media\/products\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/.test(x)).slice(0,12);
 const stockRaw=Number(String(raw.stock??'').replace(/[^\d-]/g,''));
 return {
  source,
  externalId,
  externalUrl,
  sku,
  name:name||`Produto importado ${externalId||sku}`,
  slug:slugify(name)||slugify(`${source}-${externalId||sku}`),
  description:text(raw.description,8000),
  category:text(raw.category||'Importados',70),
  priceCents:Math.round(parsePriceBR(raw.price)*100),
  stock:Number.isFinite(stockRaw)&&stockRaw>0?Math.min(Math.floor(stockRaw),100000):0,
  images,
 };
}

export function normalizeImportBatch(body){
 const source=IMPORT_SOURCES.includes(body?.source)?body.source:null;
 if(!source)throw Object.assign(new Error('Fonte inválida: use mercadolivre, shopee ou csv'),{status:400});
 const items=Array.isArray(body.items)?body.items:[];
 if(!items.length)throw Object.assign(new Error('Nenhum item para importar'),{status:400});
 if(items.length>500)throw Object.assign(new Error('Limite de 500 itens por importação'),{status:400});
 const seen=new Set(),normalized=[],errors=[];
 items.forEach((raw,index)=>{
  try{
   const item=normalizeImportItem(raw,source);
   const key=item.externalId?`${source}:${item.externalId}`:item.sku?`sku:${item.sku}`:`slug:${item.slug}`;
   if(seen.has(key)){errors.push({index,error:'Duplicado dentro do arquivo'});return;}
   seen.add(key);normalized.push(item);
  }catch(e){errors.push({index,error:e.message});}
 });
 return {source,items:normalized,errors};
}
