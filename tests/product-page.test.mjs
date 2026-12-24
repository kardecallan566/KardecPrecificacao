import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProductPage,marketplaceFromUrl} from '../server/product-page.js';

test('link: só aceita Mercado Livre e Shopee em https',()=>{
  assert.equal(marketplaceFromUrl('https://produto.mercadolivre.com.br/MLB-1234567890-x'),'mercadolivre');
  assert.equal(marketplaceFromUrl('https://shopee.com.br/produto-i.1.2'),'shopee');
  assert.equal(marketplaceFromUrl('https://exemplo.com/produto'),null);
  assert.equal(marketplaceFromUrl('http://shopee.com.br/produto-i.1.2'),null);
});

test('link: extrai título, foto, preço e descrição do JSON-LD/OG',()=>{
  const html=`<html><head><title>Miniatura Dragão | Mercado Livre</title>
  <meta property="og:image" content="https://http2.mlstatic.com/dragao.jpg">
  <meta property="og:description" content="Dragão impresso em 3D &amp; pintado à mão">
  <script type="application/ld+json">{"@type":"Product","name":"Miniatura Dragão","offers":{"@type":"Offer","price":"49.90"}}</script>
  </head><body></body></html>`;
  const {source,item}=parseProductPage(html,'https://produto.mercadolivre.com.br/MLB-1234567890-miniatura');
  assert.equal(source,'mercadolivre');
  assert.equal(item.name,'Miniatura Dragão');
  assert.equal(item.price,49.9);
  assert.equal(item.image,'https://http2.mlstatic.com/dragao.jpg');
  assert.equal(item.externalId,'MLB1234567890');
  assert.match(item.description,/pintado à mão/);
});

test('link: página bloqueada/sem dados gera erro claro',()=>{
  assert.throws(()=>parseProductPage('<html><head><title>Shopee</title></head></html>','https://shopee.com.br/x-i.1.2'),/Não consegui ler/);
});

test('link: resultado parcial não falha, lista o que faltou',()=>{
  const html='<html><head><title>Miniatura Gato | Mercado Livre</title><meta property="og:image" content="https://http2.mlstatic.com/gato.jpg"></head></html>';
  const {item,missing}=parseProductPage(html,'https://produto.mercadolivre.com.br/MLB-1234567890-gato');
  assert.equal(item.name,'Miniatura Gato');
  assert.equal(item.image,'https://http2.mlstatic.com/gato.jpg');
  assert.deepEqual(missing,['preço','descrição']);
});
