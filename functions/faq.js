import {shell} from '../server/render.js';
import {htmlResponse} from '../server/http.js';
const QA=[
 ['Onde eu compro as peças?','A compra é fechada nos canais oficiais da loja, principalmente na Shopee, com pagamento e entrega protegidos pelo marketplace. Aqui no site você conhece o catálogo e clica pra comprar.'],
 ['Qual é o prazo de produção e entrega?','Peças marcadas como pronta entrega saem conforme o prazo do anúncio no marketplace. Peças sob demanda são produzidas após o pedido — o prazo total aparece no anúncio antes de você fechar a compra.'],
 ['Vocês fazem encomenda personalizada?','Sim. Chama a gente pelos canais da loja com referência, foto ou link do modelo que você quer. A gente avalia, passa o orçamento e só produz depois da sua aprovação.'],
 ['Qual material vocês usam?','Imprimimos em 3D principalmente com PLA e PETG, escolhidos conforme a peça: PLA pra decoração e detalhes, PETG quando precisa de mais resistência. O material de cada produto está na descrição dele.'],
 ['Posso escolher a cor da peça?','Na maioria das peças, sim, sob consulta antes de fechar o pedido. Fala com a gente pelos canais da loja informando o produto e a cor que você quer.'],
 ['E se a peça chegar com defeito?','Compras pelos marketplaces têm a proteção da plataforma: você pode abrir reclamação pelo app dentro do prazo da garantia da compra. Se algo der errado, chama a gente também — a gente ajuda a resolver.'],
 ['Vocês trocam se eu mudar de ideia?','Como a compra é feita pelo marketplace, trocas e devoluções seguem as regras da plataforma e do Código de Defesa do Consumidor. Peças personalizadas, feitas sob medida pra você, podem ter condições diferentes — confirmamos tudo antes de produzir.'],
];
export function onRequestGet(){
 const body=`<main class="detail-page faq-page">
  <p class="eyebrow">PERGUNTAS FREQUENTES</p>
  <h1>Dúvidas sobre a KLG?</h1>
  <p class="muted">Prazos, encomendas, material e trocas — o essencial antes de fechar sua peça.</p>
  <div class="faq-list">${QA.map(([q,a])=>`<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  <aside class="blog-cta"><h2>Não achou sua dúvida?</h2><p>Veja o catálogo ou fale com a gente pelos canais oficiais da loja.</p><a href="/#catalogo">Explorar o catálogo ↗</a></aside>
 </main>`;
 const faqLd={'@context':'https://schema.org','@type':'FAQPage',mainEntity:QA.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))};
 return htmlResponse(shell({title:'Perguntas frequentes',description:'Prazos, encomenda personalizada, material PLA/PETG, trocas e onde comprar as peças 3D da Kardlottgeek.',body,canonical:'https://kardlgeek.pages.dev/faq',bodyClass:'blog-body',extraCss:['/assets/blog.css'],extraScripts:['/assets/track.js'],jsonLd:[faqLd]}));
}
