import {esc,arr,htmlResponse} from '../../server/http.js';
import {shell} from '../../server/render.js';
import {siteOrigin,breadcrumbJsonLd} from '../../server/seo.js';
import {getDb} from '../../server/db.js';

const COLLECTIONS={
 'setup-gamer':{title:'Setup gamer',desc:'Suportes, personagens e peças 3D pra deixar seu setup gamer com personalidade.',terms:['headset','suporte','gamer','personagem','colecao','celular','mesa']},
 'presente':{title:'Presentes & personalizados',desc:'Peças impressas em 3D pra presentear: coração, amor, miniaturas e lembranças únicas.',terms:['presente','coracao','love','amor','personalizado','caixa','coelhinho']},
 'casa':{title:'Casa & decoração',desc:'Decoração criativa em impressão 3D: vasos, suportes, organizadores e objetos pra casa.',terms:['decoracao','vaso','suporte','organizador','jardim','escorredor','placa','cruz','anjo','cristo']},
 'miniaturas':{title:'Miniaturas & bonecos',desc:'Miniaturas, personagens e colecionáveis impressos em 3D pra prateleira e coleção.',terms:['miniatura','boneco','personagem','colecao','molde','capivara','trofeu']},
};
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export async function onRequestGet({env,params,request}){
 const col=COLLECTIONS[params.slug];
 if(!col)return new Response('Coleção não encontrada',{status:404});
 if(!getDb(env))return new Response('Loja em configuração',{status:503});
 try{
  const rows=await getDb(env).prepare("SELECT * FROM products WHERE status='published' ORDER BY featured DESC,updated_at DESC LIMIT 500").all();
  const products=(rows.results||[]).filter(p=>{const hay=norm(p.name+' '+(p.category||'')+' '+(p.description||''));return col.terms.some(t=>hay.includes(t))});
  const origin=siteOrigin(env,request);
  const cards=products.map(p=>{
   const image=arr(p.images_json)[0];
   const price=p.price_cents>0?'R$ '+(p.price_cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2}):'Ver preço';
   return `<article class="product-card"><a class="product-photo" href="/produto/${esc(p.slug)}">${image?`<img loading="lazy" decoding="async" width="600" height="600" data-remove-bg src="${esc(image)}" alt="${esc(p.name)}">`:'<span class="no-photo">✳</span>'}<span class="availability-pill ${p.stock>0?'ready':'consult'}">${p.stock>0?'PRONTA ENTREGA':'SOB ENCOMENDA'}</span></a><div class="product-body"><span class="product-category">${esc(p.category||'Produtos')}</span><h3>${esc(p.name)}</h3><div class="product-price"><b>${price}</b><a href="/produto/${esc(p.slug)}">↗</a></div><a class="product-detail-link" href="/produto/${esc(p.slug)}">Ver detalhes e comprar <span>↗</span></a></div></article>`;
  }).join('');
  const body=`<nav class="detail-back" aria-label="Trilha de navegação"><a href="/">Loja</a> › <a href="/#colecoes">Coleções</a> › <span aria-current="page">${esc(col.title)}</span></nav><div class="collection-hero"><p class="eyebrow">COLEÇÃO KLG</p><h1>${esc(col.title)} em impressão 3D</h1><p>${esc(col.desc)}</p><p class="muted">${products.length} ${products.length===1?'peça':'peças'} nesta coleção</p></div><div class="product-grid">${cards||'<div class="empty-state">Nenhuma peça nesta coleção ainda.</div>'}</div>`;
  return htmlResponse(shell({
   title:`${col.title} em impressão 3D`,description:col.desc,body,
   canonical:`${origin}/colecao/${params.slug}`,
   image:products.length?arr(products[0].images_json)[0]||'':'',imageAlt:col.title,
   extraScripts:['/assets/cutout.js','/assets/track.js'],
   jsonLd:[breadcrumbJsonLd(origin,[{name:'Loja',path:'/'},{name:'Coleções',path:'/#colecoes'},{name:col.title,path:`/colecao/${params.slug}`}]),
    {'@context':'https://schema.org','@type':'ItemList',name:col.title,itemListElement:products.slice(0,20).map((p,i)=>({'@type':'ListItem',position:i+1,url:`${origin}/produto/${p.slug}`,name:p.name}))}],
  }));
 }catch{return new Response('Coleção temporariamente indisponível',{status:503})}
}
