import {esc,arr} from '../server/http.js';
import {getDb} from '../server/db.js';
import {siteOrigin} from '../server/seo.js';

// Home com produtos no HTML inicial (SEO e leitura sem JavaScript).
// O store.js assume a grade depois que carrega, com busca e filtros.
export async function onRequestGet({env,request,next}){
 const asset=env.ASSETS?await env.ASSETS.fetch(request):await next();
 if(!getDb(env)||!asset.ok)return asset;
 try{
  const rows=await getDb(env).prepare("SELECT slug,name,price_cents,images_json,category,product_kind FROM products WHERE status='published' ORDER BY featured DESC,updated_at DESC LIMIT 24").all();
  const products=rows.results||[];
  if(!products.length)return asset;
  const origin=siteOrigin(env,request);
  const brl=c=>c>0?'R$ '+(c/100).toFixed(2).replace('.',','):'Ver preço';
  const cards=products.map(p=>{
   const img=arr(p.images_json)[0]||'';
   return `<article class="product-card"><a href="/produto/${encodeURIComponent(p.slug)}">${img?`<img loading="lazy" src="${esc(img)}" alt="${esc(p.name)}">`:''}<h3>${esc(p.name)}</h3><p>${esc(p.category||'')}</p><strong>${brl(p.price_cents)}</strong></a></article>`;
  }).join('');
  const jsonLd=JSON.stringify({'@context':'https://schema.org','@type':'ItemList',itemListElement:products.map((p,i)=>({'@type':'ListItem',position:i+1,url:`${origin}/produto/${p.slug}`,name:p.name}))});
  let html=await asset.text();
  html=html.replace('<div id="catalogGrid" class="product-grid"><div class="empty-state">Preparando a vitrine KLG...</div></div>',
   `<div id="catalogGrid" class="product-grid">${cards}</div>`);
  html=html.replace('</head>',`<script type="application/ld+json">${jsonLd.replace(/</g,'\\u003c')}</script></head>`);
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=300'}});
 }catch{
  return asset;
 }
}
