import {esc,slugify} from '../server/http.js';
import {siteOrigin} from '../server/seo.js';
import {getDb} from '../server/db.js';
const lastmod=value=>{
 if(!value)return '';
 const date=new Date(String(value).includes('T')?value:String(value).replace(' ','T')+'Z');
 return Number.isNaN(date.getTime())?'':`<lastmod>${date.toISOString().slice(0,10)}</lastmod>`;
};
export async function onRequestGet({env,request}){
 const origin=siteOrigin(env,request);
 const urls=[{path:'/'},{path:'/blog/'},{path:'/faq'},{path:'/calculadora'},{path:'/gerador-anuncio'},{path:'/colecao/setup-gamer'},{path:'/colecao/presente'},{path:'/colecao/casa'},{path:'/colecao/miniaturas'}];
 if(getDb(env)){
  const [products,posts,categories]=await Promise.all([
   getDb(env).prepare("SELECT slug,updated_at FROM products WHERE status='published' ORDER BY updated_at DESC LIMIT 5000").all(),
   getDb(env).prepare("SELECT slug,updated_at,published_at FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT 5000").all(),
   getDb(env).prepare("SELECT DISTINCT category FROM products WHERE status='published' AND category<>''").all(),
  ]);
  urls.push(...(categories.results||[]).map(r=>({path:`/categoria/${slugify(r.category)}`})));
  urls.push(...(products.results||[]).map(r=>({path:`/produto/${encodeURIComponent(r.slug)}`,updated:r.updated_at})));
  urls.push(...(posts.results||[]).map(r=>({path:`/blog/${encodeURIComponent(r.slug)}`,updated:r.updated_at||r.published_at})));
 }
 const seen=new Set();
 const body='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  +urls.filter(u=>!seen.has(u.path)&&seen.add(u.path)).map(u=>`<url><loc>${esc(origin+u.path)}</loc>${lastmod(u.updated)}</url>`).join('')
  +'</urlset>';
 return new Response(body,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public,max-age=3600'}});
}
