import test from 'node:test';import assert from 'node:assert/strict';
import {parsePriceBR,extractExternalId,normalizeImportBatch} from '../server/importer.js';

test('importador: preço brasileiro e IDs de marketplace',()=>{
 assert.equal(parsePriceBR('R$ 1.234,56'),1234.56);
 assert.equal(parsePriceBR('49,90'),49.9);
 assert.equal(parsePriceBR(39.9),39.9);
 assert.equal(parsePriceBR('lixo'),0);
 assert.equal(extractExternalId('mercadolivre','https://produto.mercadolivre.com.br/MLB-1234567890-miniatura'), 'MLB1234567890');
 assert.equal(extractExternalId('shopee','https://shopee.com.br/produto-i.123456.7890123456'),'7890123456');
});

test('importador: normaliza lote, deduplica e reporta erro por item',()=>{
 const {source,items,errors}=normalizeImportBatch({source:'shopee',items:[
  {name:'Dragão articulado',price:'59,90',stock:'4',sku:'DRG-01',externalUrl:'https://shopee.com.br/dragao-i.111.222333444',image:'https://example.org/dragao.jpg'},
  {name:'Duplicado',externalId:'222333444'},
  {price:10},
 ]});
 assert.equal(source,'shopee');
 assert.equal(items.length,1);
 assert.equal(items[0].externalId,'222333444');
 assert.equal(items[0].priceCents,5990);
 assert.equal(items[0].stock,4);
 assert.equal(errors.length,2);
 assert.throws(()=>normalizeImportBatch({source:'outro',items:[{name:'x'}]}),/Fonte inválida/);
});
