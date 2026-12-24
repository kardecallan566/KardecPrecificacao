import {esc,arr,slugify,htmlResponse} from '../../server/http.js';
import {shell} from '../../server/render.js';
import {siteOrigin,breadcrumbJsonLd} from '../../server/seo.js';
import {getDb} from '../../server/db.js';

export async function onRequestGet({env,params,request}){
 if(!getDb(env))return new Response('Loja em configuração',{status:503});
 try{
  const rows=await getDb(env).prepare("SELECT * FROM products WHERE status='published' ORDER BY featured DESC,updated_at DESC LIMIT 500").all();
  const products=(rows.results||[]).filter(p=>slugify(p.category)===params.slug);
  if(!products.length)return new Response('Categoria não encontrada',{status:404});
  const category=products[0].category;
  const origin=siteOrigin(env,request);
  const cards=products.map(p=>{
   const image=arr(p.images_json)[0];
   const affiliate=p.product_kind==='affiliate';
   const price=p.price_cents>0?'R$ '+(p.price_cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2}):'Ver preço';
   return `<article class="product-card"><a href="/produto/${esc(p.slug)}"><div class="product-photo">${image?`<img loading="lazy" src="${esc(image)}" alt="${esc(p.name)}">`:'<span class="no-photo">✳</span>'}<span class="pill">${affiliate?'Recomendado':p.stock>0?'Pronta entrega':'Sob encomenda'}</span></div><div class="product-body"><span class="product-category">${esc(p.category)}</span><h3>${esc(p.name)}</h3><div class="product-price"><b>${price}</b><span>Ver detalhes ↗</span></div></div></a></article>`;
  }).join('');
  const body=`<nav aria-label="Trilha de navegação"><a href="/">Loja</a> › <span aria-current="page">${esc(category)}</span></nav><p class="eyebrow">CATEGORIA KLG</p><h1>${esc(category)} em impressão 3D</h1><p>Peças de ${esc(category.toLowerCase())} selecionadas e produzidas pela Kardlottgeek, com compra pelos canais oficiais da loja.</p><div class="product-grid">${cards}</div>`;
  return htmlResponse(shell({
   title:`${category} em impressão 3D`,
   description:`Veja peças de ${category.toLowerCase()} em impressão 3D na Kardlottgeek: preços, fotos e canais oficiais de compra.`,
   body,canonical:`${origin}/categoria/${params.slug}`,image:arr(products[0].images_json)[0]||'',imageAlt:products[0].name,
   jsonLd:[breadcrumbJsonLd(origin,[{name:'Loja',path:'/'},{name:category,path:`/categoria/${params.slug}`}])],
  }));
 }catch{
  return new Response('Categoria temporariamente indisponível',{status:503});
 }
}
