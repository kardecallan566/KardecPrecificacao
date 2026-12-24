import test from 'node:test';import assert from 'node:assert/strict';
import {calculateQuote,parseMakerworldUrl,licenseAllowed} from '../server/pricing.js';
test('reconhece o modelo e perfil do Halloween',()=>{let p=parseMakerworldUrl('https://makerworld.com/pt/models/1833809-halloween-ghost-led-tea-light-melting-candle#profileId-1958439');assert.equal(p.modelId,'1833809');assert.equal(p.profileId,'1958439');assert.match(p.title,/Halloween Ghost/)});
test('bloqueia URLs externas e HTTP',()=>{for(let u of ['https://evil.com/models/123-hi','http://makerworld.com/en/models/123-hi','https://makerworld.com/pt/other/12'])assert.throws(()=>parseMakerworldUrl(u));});
test('preço de equilíbrio cobre custo e taxas reais sobre venda',()=>{let q=calculateQuote({grams:100,hours:3,units:1,salePrice:60},{marketplacePercent:20,marketplaceFixed:4.5,targetMarginPercent:25});assert.equal(q.costs.marketplace,16.5);assert.ok(q.breakEven>q.costs.production);assert.equal(q.contribution,Math.round((60-16.5-q.costs.production)*100)/100);assert.ok(q.suggested>q.breakEven)});
test('uma impressão em lote divide gramas, energia, tempo e mão de obra, não tarifa por item',()=>{const c={marketplaceFixed:4.5,packaging:1.2,adsPerSale:2};let single=calculateQuote({grams:100,hours:2,units:1},c);let batch=calculateQuote({grams:100,hours:2,units:5},c);assert.equal(single.costs.packaging,batch.costs.packaging);assert.equal(single.costs.ads,batch.costs.ads);assert.ok(batch.costs.material<single.costs.material);assert.ok(batch.breakEven>4.5);});
test('percentuais inválidos e dados fictícios falham',()=>{assert.throws(()=>calculateQuote({grams:-3,hours:1}));assert.throws(()=>calculateQuote({grams:1,hours:1},{marketplacePercent:90,taxPercent:10}));assert.throws(()=>calculateQuote({grams:1,hours:1},{targetMarginPercent:95}));assert.throws(()=>calculateQuote({grams:1,hours:1,units:1.5}));});
test('MakerWorld precisa de autorização comercial documentada',()=>{const u='https://makerworld.com/en/models/1833809';assert.equal(licenseAllowed('pending','',u),false);assert.equal(licenseAllowed('own_design','',u),false);assert.equal(licenseAllowed('approved','comprovante.pdf',u),true);assert.equal(licenseAllowed('own_design','', ''),true);});

test('calcula preços separados para Shopee e Mercado Livre',()=>{const q=calculateQuote({grams:100,hours:3,units:1},{shopeePercent:20,shopeeFixed:4.5,shopeeFreeShipping:2,mercadoLivrePercent:16,mercadoLivreFixed:6,mercadoLivreShipping:8,targetMarginPercent:25});assert.ok(q.platforms.shopee.suggested>q.costs.production);assert.ok(q.platforms.mercadoLivre.suggested>q.platforms.shopee.suggested);assert.equal(q.platforms.shopee.fees,Math.round((q.platforms.shopee.suggested*.2+6.5)*100)/100);assert.equal(q.platforms.mercadoLivre.fees,Math.round((q.platforms.mercadoLivre.suggested*.16+14)*100)/100);});

test('tarifa fixa Shopee configurável: faixa principal e modo manual',()=>{
 const tiered=calculateQuote({grams:100,hours:3},{shopeeFixed:7});
 assert.equal(tiered.platforms.shopee.fixed,7);
 const manual=calculateQuote({grams:100,hours:3},{shopeeUseTieredFixed:0,shopeeFixed:10,shopeeFreeShipping:2});
 assert.equal(manual.platforms.shopee.fixed,10);
 assert.equal(manual.platforms.shopee.fees,Math.round((manual.platforms.shopee.suggested*.2+12)*100)/100);
 assert.throws(()=>calculateQuote({grams:100,hours:3},{shopeeUseTieredFixed:2}),/shopeeUseTieredFixed/);
});

test('break-even Shopee resolve a faixa da tarifa fixa',()=>{
 const q=calculateQuote({grams:500,hours:10});
 assert.equal(q.platforms.shopee.breakEven,106.42);
 const atBreakEven=calculateQuote({grams:500,hours:10,salePrice:q.platforms.shopee.breakEven});
 assert.equal(atBreakEven.platforms.shopee.fixed,20);
 assert.ok(Math.abs(atBreakEven.platforms.shopee.contribution)<=0.01);
});
