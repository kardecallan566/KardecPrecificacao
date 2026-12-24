import {esc} from './http.js';

// Origem pública única: defina SITE_URL na Cloudflare (ex.: https://loja.exemplo.com.br)
// para canonical/OG/sitemap não apontarem para domínio de preview.
export function siteOrigin(env,request){
 const configured=String(env?.SITE_URL||'').trim().replace(/\/$/,'');
 if(/^https?:\/\/[^/]+$/.test(configured))return configured;
 return new URL(request.url).origin;
}
export function absoluteUrl(origin,value){
 if(!value)return '';
 try{return new URL(value,origin+'/').href}catch{return ''}
}
export const jsonLdScript=data=>`<script type="application/ld+json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script>`;
export function breadcrumbJsonLd(origin,items){
 return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((item,index)=>({'@type':'ListItem',position:index+1,name:item.name,item:absoluteUrl(origin,item.path)}))};
}
export function metaTags({title,description,canonical,image,imageAlt,type='website',publishedAt,modifiedAt,tags=[]}){
 const fullTitle=`${title} · Kardlottgeek`;
 const desc=String(description||'Loja de impressão 3D da Kardlottgeek.').slice(0,300);
 const img=image?absoluteUrl(canonical?new URL(canonical).origin:'https://invalid.local',image):'';
 return [
  `<title>${esc(fullTitle)}</title>`,
  `<meta name="description" content="${esc(desc)}">`,
  canonical?`<link rel="canonical" href="${esc(canonical)}">`:'',
  `<meta property="og:type" content="${esc(type)}">`,
  `<meta property="og:site_name" content="Kardlottgeek">`,
  `<meta property="og:locale" content="pt_BR">`,
  `<meta property="og:title" content="${esc(fullTitle)}">`,
  `<meta property="og:description" content="${esc(desc)}">`,
  canonical?`<meta property="og:url" content="${esc(canonical)}">`:'',
  img?`<meta property="og:image" content="${esc(img)}"><meta property="og:image:alt" content="${esc(imageAlt||title)}">`:'',
  publishedAt?`<meta property="article:published_time" content="${esc(publishedAt)}">`:'',
  modifiedAt?`<meta property="article:modified_time" content="${esc(modifiedAt)}">`:'',
  ...tags.map(tag=>`<meta property="article:tag" content="${esc(tag)}">`),
  `<meta name="twitter:card" content="${img?'summary_large_image':'summary'}">`,
  `<meta name="twitter:title" content="${esc(fullTitle)}">`,
  `<meta name="twitter:description" content="${esc(desc)}">`,
  img?`<meta name="twitter:image" content="${esc(img)}"><meta name="twitter:image:alt" content="${esc(imageAlt||title)}">`:'',
 ].join('');
}
