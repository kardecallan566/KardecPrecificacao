import {shell} from '../server/render.js';
import {htmlResponse} from '../server/http.js';
export function onRequestGet(){
 const body=`<main class="detail-page calc-page">
  <p class="eyebrow">FERRAMENTA GRÁTIS KLG</p>
  <h1>Gerador de título e descrição de anúncio</h1>
  <p class="muted">Preencha o básico do produto e receba 3 títulos otimizados (até 120 caracteres) e uma descrição completa, prontos pra colar na Shopee ou no Mercado Livre.</p>
  <div class="calc-form">
   <label>Produto<input id="g-produto" type="text" placeholder="Ex.: Suporte de headset gamer" maxlength="80"></label>
   <label>Principal benefício<input id="g-beneficio" type="text" placeholder="Ex.: organiza e protege seu fone" maxlength="80"></label>
   <label>Material<input id="g-material" type="text" placeholder="Ex.: PETG premium" maxlength="40"></label>
   <label>Uso ideal<input id="g-uso" type="text" placeholder="Ex.: setup gamer e escritório" maxlength="60"></label>
   <label>Medidas<input id="g-dimensoes" type="text" placeholder="Ex.: 12 x 8 x 20 cm" maxlength="60"></label>
   <label>Quantidade<input id="g-quantidade" type="text" placeholder="Ex.: 1 unidade" maxlength="30"></label>
  </div>
  <div id="g-resultado"></div>
  <aside class="blog-cta"><h2>Já sabe quanto cobrar?</h2><p>Use nossa calculadora de preço Shopee x Mercado Livre e anuncie sem prejuízo.</p><a href="/calculadora">Abrir a calculadora ↗</a></aside>
 </main>`;
 return htmlResponse(shell({title:'Gerador de título e descrição de anúncio Shopee e Mercado Livre',description:'Gere título otimizado e descrição completa de anúncio para Shopee e Mercado Livre em segundos. Ferramenta grátis da Kardlottgeek.',body,canonical:'https://kardlgeek.pages.dev/gerador-anuncio',bodyClass:'blog-body',extraCss:['/assets/blog.css'],extraScripts:['/assets/gerador.js','/assets/track.js']}));
}
