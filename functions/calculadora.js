import {shell} from '../server/render.js';
import {htmlResponse} from '../server/http.js';
export function onRequestGet(){
 const body=`<main class="detail-page calc-page">
  <p class="eyebrow">FERRAMENTA GRÁTIS KLG</p>
  <h1>Quanto cobrar na Shopee e no Mercado Livre?</h1>
  <p class="muted">Informe seu custo e a margem que quer ganhar. A calculadora soma as taxas de cada marketplace e mostra o preço de anúncio ideal nos dois — lado a lado.</p>
  <div class="calc-form">
   <label>Custo do produto (R$)<input id="calc-custo" type="number" min="0" step="0.01" value="20" inputmode="decimal"></label>
   <label>Embalagem (R$)<input id="calc-embalagem" type="number" min="0" step="0.01" value="2" inputmode="decimal"></label>
   <label>Frete que você paga (R$)<input id="calc-frete" type="number" min="0" step="0.01" value="0" inputmode="decimal"></label>
   <label>Margem de lucro desejada (%)<input id="calc-margem" type="number" min="0" max="80" step="1" value="30" inputmode="decimal"></label>
  </div>
  <div id="calc-resultado" class="calc-grid"></div>
  <aside class="blog-cta"><h2>Vende impressão 3D também?</h2><p>Veja como precificamos nossas peças ou peça uma encomenda personalizada.</p><a href="/#catalogo">Explorar o catálogo ↗</a></aside>
 </main>`;
 return htmlResponse(shell({title:'Calculadora de preço Shopee e Mercado Livre',description:'Calcule quanto cobrar na Shopee e no Mercado Livre somando taxas, custo e margem de lucro. Ferramenta grátis da Kardlottgeek.',body,canonical:'https://kardlgeek.pages.dev/calculadora',bodyClass:'blog-body',extraCss:['/assets/blog.css'],extraScripts:['/assets/calculadora.js','/assets/track.js']}));
}
