// Extração de metadados públicos de uma página de produto colada pelo
// administrador (Open Graph / JSON-LD). Não acessa conta, não usa cookie
// nem sessão: é a mesma informação que a página expõe para compartilhamento.
import {text} from './http.js';
import {parsePriceBR,extractExternalId} from './importer.js';

const ALLOWED_HOSTS=[/(^|\.)mercadolivre\.com\.br$/i,/(^|\.)mercadolibre\.com(\.[a-z]{2})?$/i,/(^|\.)shopee\.com\.br$/i,/^s\.shopee\.com\.br$/i,/^shope\.ee$/i];

export function marketplaceFromUrl(value){
 let url;try{url=new URL(value);}catch{return null;}
 if(url.protocol!=='https:')return null;
 if(!ALLOWED_HOSTS.some(re=>re.test(url.hostname)))return null;
 if(/shopee|shope\.ee/i.test(url.hostname))return 'shopee';
 return 'mercadolivre';
}

function decodeEntities(s){
 return String(s||'')
  .replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'")
  .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ')
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
  .replace(/\s+/g,' ').trim();
}
function metaContent(html,keys){
 for(const key of keys){
  const patterns=[
   new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`,'i'),
   new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`,'i'),
  ];
  for(const re of patterns){const m=html.match(re);if(m&&decodeEntities(m[1]))return decodeEntities(m[1]);}
 }
 return '';
}
function jsonLdProduct(html){
 const blocks=[...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
 for(const [,raw] of blocks){
  try{
   const data=JSON.parse(raw.trim());
   const nodes=Array.isArray(data)?data:[data,...(data['@graph']||[])];
   const product=nodes.find(n=>n&&String(n['@type']||'').toLowerCase().includes('product'));
   if(product)return product;
  }catch{/* bloco inválido: ignora */}
 }
 return null;
}

export function parseProductPage(html,url){
 const source=marketplaceFromUrl(url);
 const ld=jsonLdProduct(html);
 const offers=Array.isArray(ld?.offers)?ld.offers[0]:ld?.offers;
 const titleTag=decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'');
 const name=text(decodeEntities(ld?.name||metaContent(html,['og:title','twitter:title'])||titleTag)
  .replace(/\s*[|\-–]\s*(Mercado Livre|Shopee).*$/i,''),140);
 const imageRaw=ld?.image?(Array.isArray(ld.image)?ld.image[0]:ld.image)
  :metaContent(html,['og:image','twitter:image','og:image:url'])
  ||decodeEntities((html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i)||[])[1]||'')
  ||decodeEntities((html.match(/itemprop=["']image["'][^>]+content=["']([^"']+)["']/i)||[])[1]||'');
 const image=typeof imageRaw==='string'?imageRaw:(imageRaw?.url||'');
 const description=text(decodeEntities(ld?.description||metaContent(html,['og:description','description','twitter:description'])),2000);
 const priceRaw=(offers?.price??offers?.lowPrice??metaContent(html,['product:price:amount','og:price:amount']))
  ||decodeEntities((html.match(/itemprop=["']price["'][^>]+content=["']([^"']+)["']/i)||[])[1]||'');
 const price=parsePriceBR(priceRaw);
 if(!name||/^(mercado livre|shopee|página não encontrada|page not found)$/i.test(name)||/segurança|captcha|verificação|security/i.test(name)){
  throw Object.assign(new Error('Não consegui ler os dados desse link — o marketplace pode ter bloqueado a leitura. Tente o link completo do anúncio ou cadastre pelo CSV.'),{status:422});
 }
 const item={
   name,
   description,
   price:price||'',
   stock:Math.max(0,Math.floor(Number(offers?.inventoryLevel?.value??offers?.inventoryLevel??ld?.inventoryLevel?.value??0))||0),
   externalUrl:url,
   externalId:extractExternalId(source,url),
   image:image&&/^https:\/\//i.test(image)?image:'',
   category:'Importados',
  };
 const missing=[['foto',item.image],['preço',item.price],['descrição',item.description]].filter(([,v])=>!v).map(([k])=>k);
 return {
  source,
  missing,
  item,
 };
}

export async function fetchProductPage(rawUrl){
 let url=String(rawUrl||'').trim();
 if(!marketplaceFromUrl(url))throw Object.assign(new Error('Link não reconhecido. Cole um link de produto do Mercado Livre ou da Shopee (https).'),{status:400});
 for(let hop=0;hop<5;hop++){
  const response=await fetch(url,{
   redirect:'manual',
   signal:AbortSignal.timeout(10000),
   headers:{'user-agent':'Mozilla/5.0 (compatible; KardlottgeekBot/1.0)','accept-language':'pt-BR,pt;q=0.9'},
  });
  if([301,302,303,307,308].includes(response.status)){
   const location=response.headers.get('location');
   if(!location)break;
   const next=new URL(location,url).toString();
   if(!marketplaceFromUrl(next))throw Object.assign(new Error('O link redireciona para fora do marketplace e foi bloqueado.'),{status:400});
   url=next;continue;
  }
  if(!response.ok)throw Object.assign(new Error(`O marketplace respondeu ${response.status} ao ler o link. Tente de novo ou cadastre pelo CSV.`),{status:422});
  const html=(await response.text()).slice(0,1500000);
  return parseProductPage(html,url);
 }
 throw Object.assign(new Error('Redirecionamentos demais nesse link.'),{status:422});
}
