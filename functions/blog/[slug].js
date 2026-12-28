import {esc,arr,htmlResponse} from '../../server/http.js';
import {STARTER_POSTS} from '../../server/blog-seed.js';
const FALLBACK_COVER=Object.fromEntries(STARTER_POSTS.map(p=>[p.slug,p.cover||'']));
import {shell,bodyText,formatDateBR} from '../../server/render.js';
import {siteOrigin,absoluteUrl,breadcrumbJsonLd} from '../../server/seo.js';
import {getDb} from '../../server/db.js';

export async function onRequestGet({env,params,request}){
 if(!getDb(env))return new Response('Blog em configuração',{status:503});
 try{
  const p=await getDb(env).prepare("SELECT * FROM posts WHERE slug=? AND status='published'").bind(params.slug).first();
  if(!p)return new Response('Artigo não encontrado',{status:404});
  const origin=siteOrigin(env,request);
  const canonical=`${origin}/blog/${p.slug}`;
  const tags=arr(p.tags_json);
  const related=await getDb(env).prepare("SELECT slug,title,excerpt,cover_url,published_at FROM posts WHERE status='published' AND id<>? ORDER BY published_at DESC LIMIT 3").bind(p.id).all();
  const relatedHtml=(related.results||[]).length?`<section class="blog-related"><h2>Continue explorando</h2><div class="blog-index-grid">${related.results.map(r=>`<article class="editorial-card"><a href="/blog/${encodeURIComponent(r.slug)}"><div class="editorial-image">${(r.cover_url||FALLBACK_COVER[r.slug]||'')?`<img loading="lazy" data-remove-bg src="${esc((r.cover_url||FALLBACK_COVER[r.slug]||''))}" alt="${esc(r.title)}">`:'<span>✳</span>'}</div><div class="editorial-meta">${esc(formatDateBR(r.published_at))}</div><h3>${esc(r.title)}</h3><p>${esc(r.excerpt)}</p><span>LER ARTIGO ↗</span></a></article>`).join('')}</div></section>`:'';
  let productsHtml='';
  try{const normT=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const terms=[...tags.map(normT),...normT(p.title).split(/[^a-z0-9]+/).filter(w=>w.length>3)];
   const pr=await getDb(env).prepare("SELECT name,slug,price_cents,images_json,stock,category,description FROM products WHERE status='published' LIMIT 200").all();
   const scored=(pr.results||[]).map(x=>{const hay=normT(x.name+' '+(x.category||'')+' '+(x.description||''));return{...x,score:terms.filter(t=>t&&hay.includes(t)).length+(x.stock>0?1:0)}}).sort((a,b)=>b.score-a.score).slice(0,4);
   if(scored.length)productsHtml=`<section class="blog-products"><h2>Peças KLG pra você</h2><div class="related-grid">${scored.map(x=>{const im=arr(x.images_json)[0];return `<a class="related-card" href="/produto/${esc(x.slug)}"><div class="related-photo">${im?`<img loading="lazy" decoding="async" width="400" height="400" data-remove-bg src="${esc(im)}" alt="${esc(x.name)}">`:'<span>✳</span>'}</div><b>${esc(x.name)}</b><strong>${x.price_cents>0?'R$ '+(x.price_cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2}):'Ver preço'}</strong></a>`}).join('')}</div></section>`;}catch{}
  const body=`<article class="blog-article"><nav aria-label="Trilha de navegação"><a href="/">Loja</a> › <a href="/blog/">Blog</a> › <span aria-current="page">${esc(p.title)}</span></nav><p class="eyebrow">CADERNO KLG · IMPRESSÃO 3D</p><h1>${esc(p.title)}</h1><p class="muted">Por Kardlottgeek${p.published_at?` · <time datetime="${esc(p.published_at)}">${esc(formatDateBR(p.published_at))}</time>`:''}${tags.length?` · ${tags.map(esc).join(' · ')}`:''}</p>${(p.cover_url||FALLBACK_COVER[p.slug]||'')?`<img class="blog-cover" data-remove-bg src="${esc((p.cover_url||FALLBACK_COVER[p.slug]||''))}" alt="${esc(p.title)}">`:''}${bodyText(p.body)}<aside class="blog-cta"><h2>Gostou da ideia?</h2><p>Veja as peças da Kardlottgeek ou fale com a gente sobre um projeto personalizado.</p><a href="/#catalogo">Explorar o catálogo ↗</a></aside></article>${productsHtml}${relatedHtml}`;
  return htmlResponse(shell({
   title:p.title,
   description:p.excerpt||'Artigo sobre impressão 3D da Kardlottgeek.',
   body,canonical,image:(p.cover_url||FALLBACK_COVER[p.slug]||''),imageAlt:p.title,bodyClass:'blog-body',extraScripts:['/assets/cutout.js','/assets/track.js'],extraCss:['/assets/blog.css'],
   type:'article',publishedAt:p.published_at||'',modifiedAt:p.updated_at||'',tags,
   jsonLd:[
    {'@context':'https://schema.org','@type':'BlogPosting',headline:p.title,description:p.excerpt||'',image:(p.cover_url||FALLBACK_COVER[p.slug]||'')?absoluteUrl(origin,(p.cover_url||FALLBACK_COVER[p.slug]||'')):undefined,datePublished:p.published_at||undefined,dateModified:p.updated_at||p.published_at||undefined,author:{'@type':'Organization',name:'Kardlottgeek'},publisher:{'@type':'Organization',name:'Kardlottgeek'},mainEntityOfPage:canonical,keywords:tags.join(', ')},
    breadcrumbJsonLd(origin,[{name:'Loja',path:'/'},{name:'Blog',path:'/blog/'},{name:p.title,path:'/blog/'+p.slug}]),
   ],
  }));
 }catch{
  return new Response('Artigo temporariamente indisponível',{status:503});
 }
}
