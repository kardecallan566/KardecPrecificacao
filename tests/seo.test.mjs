import test from 'node:test';import assert from 'node:assert/strict';
import {bodyText,shell} from '../server/render.js';
import {siteOrigin} from '../server/seo.js';
import {onRequestGet as robots} from '../functions/robots.txt.js';

test('blog markdown restrito: estrutura sem HTML cru',()=>{
 const html=bodyText('## Materiais\n\n- PLA\n- PETG\n\nVeja [o catálogo](/#catalogo) e **não** use <script>alert(1)</script>.');
 assert.match(html,/<h2>Materiais<\/h2>/);
 assert.match(html,/<ul><li>PLA<\/li><li>PETG<\/li><\/ul>/);
 assert.match(html,/<a href="\/#catalogo">o catálogo<\/a>/);
 assert.match(html,/<strong>não<\/strong>/);
 assert.doesNotMatch(html,/<script>/);
 assert.match(html,/&lt;script&gt;/);
});

test('SEO: OG/Twitter absolutos, JSON-LD e SITE_URL canônico',async()=>{
 const html=shell({title:'Artigo',description:'Resumo',body:'<p>x</p>',canonical:'https://loja.example/blog/artigo',image:'/media/products/foto.jpg',type:'article',jsonLd:[{'@context':'https://schema.org','@type':'BlogPosting',headline:'Artigo'}]});
 assert.match(html,/property="og:image" content="https:\/\/loja\.example\/media\/products\/foto\.jpg"/);
 assert.match(html,/name="twitter:card" content="summary_large_image"/);
 assert.match(html,/application\/ld\+json/);
 assert.equal(siteOrigin({SITE_URL:'https://loja.example/'},new Request('https://preview.pages.dev/')),'https://loja.example');
 const response=robots({env:{SITE_URL:'https://loja.example'},request:new Request('https://preview.pages.dev/robots.txt')});
 const text=await response.text();
 assert.match(text,/Disallow: \/admin\//);
 assert.match(text,/Sitemap: https:\/\/loja\.example\/sitemap\.xml/);
});
