import {esc} from './http.js';
import {metaTags,jsonLdScript} from './seo.js';

export function shell({title,description,body,canonical='',image='',imageAlt='',type='website',publishedAt='',modifiedAt='',tags=[],jsonLd=[],bodyClass='',extraCss=[]}) {
 const css=extraCss.map(href=>`<link rel="stylesheet" href="${esc(href)}">`).join('');
 const structured=(Array.isArray(jsonLd)?jsonLd:[jsonLd]).filter(Boolean).map(jsonLdScript).join('');
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${metaTags({title,description,canonical,image,imageAlt,type,publishedAt,modifiedAt,tags})}${structured}<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/style.css">${css}</head><body class="${esc(bodyClass)}"><a class="skip-link" href="#conteudo">Pular para o conteúdo</a><div class="promo">KARDLOTTGEEK · IDEIAS QUE GANHAM FORMA</div><header class="top"><a class="logo" href="/">✳ KARDLOTT<span>GEEK</span></a><nav aria-label="Navegação principal"><a href="/">Loja</a><a href="/#colecoes">Coleções</a><a href="/blog/">Blog & ideias</a></nav></header><main class="detail-page" id="conteudo">${body}</main><footer class="foot"><a class="logo" href="/">✳ KARDLOTT<span>GEEK</span></a><p>Ideias criativas, feitas em 3D.</p><div class="footer-links"><a href="/">Voltar à loja</a><a href="/blog/">Blog & ideias</a></div><small>© ${new Date().getFullYear()} Kardlottgeek · KLG</small></footer></body></html>`;
}

// Markdown restrito e sanitizado para o blog: títulos, listas, links,
// imagens, negrito/itálico/código e citações. HTML cru nunca passa.
function inline(text){
 let out=esc(text);
 out=out.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,'<img loading="lazy" src="$2" alt="$1">');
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
  const heading=block.match(/^(#{2,4})\s+(.+)$/);
  if(heading&&lines.length===1){const level=heading[1].length;return `<h${level}>${inline(heading[2])}</h${level}>`;}
  return `<p>${lines.map(inline).join('<br>')}</p>`;
 }).join('');
}
export const formatDateBR=value=>{
 if(!value)return '';
 const date=new Date(String(value).includes('T')?value:String(value).replace(' ','T')+'Z');
 return Number.isNaN(date.getTime())?String(value).slice(0,10):date.toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'});
};
