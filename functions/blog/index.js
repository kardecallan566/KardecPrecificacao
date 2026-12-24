import {esc,arr,htmlResponse} from '../../server/http.js';
import {shell,formatDateBR} from '../../server/render.js';
import {siteOrigin,breadcrumbJsonLd} from '../../server/seo.js';
import {getDb} from '../../server/db.js';

export async function onRequestGet({env,request}){
 if(!getDb(env))return new Response('Blog em configuração',{status:503});
 try{
  const rows=await getDb(env).prepare("SELECT * FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT 80").all();
  const posts=rows.results||[];
  const featured=posts[0];
  const rest=posts.slice(1);
  const origin=siteOrigin(env,request);
  const card=p=>`<article class="editorial-card"><a href="/blog/${encodeURIComponent(p.slug)}"><div class="editorial-image">${p.cover_url?`<img loading="lazy" src="${esc(p.cover_url)}" alt="${esc(p.title)}">`:'<span>✳</span>'}</div><div class="editorial-meta">${esc((arr(p.tags_json)[0]||'CADERNO KLG').toString().toUpperCase())} · ${esc(formatDateBR(p.published_at)||'ARTIGO')}</div><h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><span>LER ARTIGO ↗</span></a></article>`;
  const feature=featured?`<section class="blog-featured"><div class="blog-featured-art">${featured.cover_url?`<img src="${esc(featured.cover_url)}" alt="${esc(featured.title)}">`:'<div class="mascote-3d" role="img" aria-label="Mascote KLG em render 3D"></div>'}</div><div class="blog-featured-copy"><span class="blog-kicker">DESTAQUE · CADERNO KLG</span><h2>${esc(featured.title)}</h2><p>${esc(featured.excerpt)}</p><a href="/blog/${encodeURIComponent(featured.slug)}">Continuar a leitura ↗</a></div></section>`:'';
  const body=`<div class="blog-shell"><section class="blog-masthead"><div><span class="blog-kicker">KARDLOTTGEEK · CADERNO DE IDEIAS</span><h1>Além da<br><em>camada.</em></h1><div class="blog-mascot-note"><div class="mascote-3d" role="img" aria-label="Mascote axolote KLG"></div><span>Oi! Vamos explorar ideias?</span></div></div><p>Um espaço para falar sobre criatividade, impressão 3D, bastidores, dicas, processos e ideias que merecem sair da tela e ganhar forma.</p></section>${feature}<div class="blog-list-heading"><h2>Histórias & descobertas</h2><span>${posts.length} ${posts.length===1?'PUBLICAÇÃO':'PUBLICAÇÕES'}</span></div><div class="blog-index-grid">${rest.map(card).join('')||(featured?'':'<div class="empty-state">Estamos preparando os primeiros artigos do Caderno KLG. Em breve, novidades por aqui.</div>')}</div><aside class="blog-lab-note"><div class="lab-stamp">KLG<br>LAB</div><div><span class="blog-kicker">DO DIGITAL AO TANGÍVEL</span><h2>Ideias em teste.<br><em>Curiosidade em movimento.</em></h2><p>Experimentos, descobertas e processos criativos — documentados camada por camada.</p></div><div class="mascote-3d" role="img" aria-label="Mascote KLG"></div></aside></div>`;
  return htmlResponse(shell({
   title:'Blog & ideias',
   description:'Artigos, dicas e bastidores de impressão 3D da Kardlottgeek.',
   body,canonical:origin+'/blog/',bodyClass:'blog-body',extraCss:['/assets/blog.css'],
   image:featured?.cover_url||'',imageAlt:featured?.title||'Blog Kardlottgeek',
   jsonLd:[breadcrumbJsonLd(origin,[{name:'Loja',path:'/'},{name:'Blog',path:'/blog/'}])],
  }));
 }catch{
  return new Response('Blog temporariamente indisponível',{status:503});
 }
}
