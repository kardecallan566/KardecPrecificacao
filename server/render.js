import {esc} from './http.js';
import {metaTags,jsonLdScript} from './seo.js';

export function shell({title,description,body,canonical='',image='',imageAlt='',type='website',publishedAt='',modifiedAt='',tags=[],jsonLd=[],bodyClass='',extraCss=[],extraScripts=[]}) {
 const scripts=extraScripts.map(src=>`<script src="${esc(src)}" defer></script>`).join('');
 const css=extraCss.map(href=>`<link rel="stylesheet" href="${esc(href)}">`).join('');
 const structured=(Array.isArray(jsonLd)?jsonLd:[jsonLd]).filter(Boolean).map(jsonLdScript).join('');
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${metaTags({title,description,canonical,image,imageAlt,type,publishedAt,modifiedAt,tags})}${structured}<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="preload" href="/assets/style.css" as="style"><link rel="stylesheet" href="/assets/style.css">${css}</head><body class="${esc(bodyClass)}"><a class="skip-link" href="#conteudo">Pular para o conteúdo</a><div class="promo"><span>IMPRESSÃO 3D SOB DEMANDA</span><i>✦</i><span>IDEIAS QUE GANHAM FORMA</span></div><header class="top"><a class="logo" href="/" aria-label="Kardlottgeek — início"><span class="logo-mark">K</span><span class="logo-text">KARDLOTT<b>GEEK</b></span></a><nav class="main-nav" aria-label="Navegação principal"><a href="/#catalogo">Loja</a><a href="/#colecoes">Coleções</a><a href="/blog/">Blog</a></nav></header><main class="detail-page" id="conteudo">${body}</main><footer class="foot"><div class="foot-grid"><div class="foot-brand"><a class="logo" href="/"><span class="logo-mark">K</span><span class="logo-text">KARDLOTT<b>GEEK</b></span></a><p>Ideias criativas, feitas em 3D. Miniaturas, decoração e presentes com personalidade geek.</p></div><nav aria-label="Loja"><h3>Loja</h3><a href="/#catalogo">Catálogo</a><a href="/#colecoes">Coleções</a></nav><nav aria-label="Conteúdo"><h3>Conteúdo</h3><a href="/blog/">Blog &amp; ideias</a><a href="/sitemap.xml">Mapa do site</a></nav></div><div class="foot-bottom"><small>© ${new Date().getFullYear()} Kardlottgeek · KLG · Produção independente.</small><small>Feito camada por camada ✦</small></div></footer>${scripts}</body></html>`;
}

// Markdown restrito e sanitizado para o blog: títulos, listas, links,
// imagens, negrito/itálico/código e citações. HTML cru nunca passa.
function inline(text){
 let out=esc(text);
 out=out.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,'<img loading="lazy" decoding="async" src="$2" alt="$1">');
 out=out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,(m,label,url)=>`<a href="${url}"${url.startsWith('http')?' rel="noopener noreferrer" target="_blank"':''}>${label}</a>`);
 out=out.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
 out=out.replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<em>$2</em>');
 out=out.replace(/`([^`]+)`/g,'<code>$1</code>');
 return out;
}
export function bodyText(s){
 const blocks=String(s||'').split(/\n\n+/).map(b=>b.trim()).filter(Boolean);
 return blocks.map(block=>{
  const lines=block.split('\n');
  if(lines.every(l=>/^\s*[-*]\s+/.test(l)))return `<ul>${lines.map(l=>`<li>${inline(l.replace(/^\s*[-*]\s+/,''))}</li>`).join('')}</ul>`;
  if(lines.every(l=>/^\s*\d+[.)]\s+/.test(l)))return `<ol>${lines.map(l=>`<li>${inline(l.replace(/^\s*\d+[.)]\s+/,''))}</li>`).join('')}</ol>`;
  if(lines.every(l=>/^\s*>\s?/.test(l)))return `<blockquote>${lines.map(l=>inline(l.replace(/^\s*>\s?/,''))).join('<br>')}</blockquote>`;
  // títulos markdown viram h2/h3 mesmo colados no parágrafo
  return lines.map(line=>{
   const heading=line.trim().match(/^(#{2,4})\s+(.+)$/);
   if(heading){const level=heading[1].length;return `<h${level}>${inline(heading[2])}</h${level}>`;}
   return `<p>${inline(line)}</p>`;
  }).join('');
 }).join('');
}
export const formatDateBR=value=>{
 if(!value)return '';
 const date=new Date(String(value).includes('T')?value:String(value).replace(' ','T')+'Z');
 return Number.isNaN(date.getTime())?String(value).slice(0,10):date.toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'});
};
