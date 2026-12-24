import {siteOrigin} from '../server/seo.js';
export function onRequestGet({env,request}){
 const origin=siteOrigin(env,request);
 const body=['User-agent: *','Allow: /','Disallow: /admin/','Disallow: /api/admin/','',`Sitemap: ${origin}/sitemap.xml`,''].join('\n');
 return new Response(body,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public,max-age=3600'}});
}
