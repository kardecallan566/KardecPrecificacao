import {esc} from '../../server/http.js';
import {siteOrigin} from '../../server/seo.js';
import {getDb} from '../../server/db.js';

export async function onRequestGet({env,request}){
 const origin=siteOrigin(env,request);
 let items='';
 if(getDb(env)){
  try{
   const rows=await getDb(env).prepare("SELECT slug,title,excerpt,published_at FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT 50").all();
   items=(rows.results||[]).map(p=>`<item><title>${esc(p.title)}</title><link>${origin}/blog/${encodeURIComponent(p.slug)}</link><guid>${origin}/blog/${encodeURIComponent(p.slug)}</guid><description>${esc(p.excerpt||'')}</description>${p.published_at?`<pubDate>${new Date(p.published_at).toUTCString()}</pubDate>`:''}</item>`).join('');
  }catch{/* feed vazio em caso de erro */}
 }
 const xml=`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Caderno KLG — Kardlottgeek</title><link>${origin}/blog/</link><description>Artigos, dicas e bastidores de impressão 3D.</description><language>pt-BR</language>${items}</channel></rss>`;
 return new Response(xml,{headers:{'content-type':'application/rss+xml; charset=utf-8','cache-control':'public, max-age=3600'}});
}
