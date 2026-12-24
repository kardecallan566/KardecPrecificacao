import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {onRequest as admin} from '../functions/api/admin/[[path]].js';
import {onRequestGet as publicProducts} from '../functions/api/products.js';
import {onRequestGet as publicProductPage} from '../functions/produto/[slug].js';

function memoryD1(){
 const sql=new DatabaseSync(':memory:');
 // Aplica todas as migrations em ordem, como o Wrangler faz no D1, para o
 // schema de teste nunca ficar atrás do código (foi o que quebrou na 0006).
 for(const file of readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('migrations/'+file,'utf8'));
 const wrap=(s,args=[])=>({
   bind:(...values)=>wrap(s,values),
   first:async()=>s.get(...args)||null,
   all:async()=>({results:s.all(...args)}),
   run:async()=>({meta:{changes:s.run(...args).changes}})
 });
 return {prepare:sqlText=>wrap(sql.prepare(sqlText)),batch:async statements=>{
  sql.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}
 },close:()=>sql.close()};
}
function request(path,method='GET',body){const headers={'X-Local-Admin-Token':'test-local-token','X-Zynutz-Admin':'1'};if(method!=='GET')headers['Content-Type']='application/json';return new Request('http://localhost:8788/api/admin/'+path,{method,headers,body:body!==undefined?JSON.stringify(body):undefined});}
const env=db=>({DB:db,LOCAL_DEV:'true',LOCAL_DEV_TOKEN:'test-local-token'});
async function call(db,path,method='GET',body){const r=await admin({request:request(path,method,body),env:env(db)});return {status:r.status,data:await r.json()};}

test('fluxo administrativo completo: catálogo, orçamento, venda, estoque, relatórios e blog',async()=>{
 const db=memoryD1();try{
  let p=await call(db,'products','POST',{name:'Fantasma autoral com LED',status:'published',licenseStatus:'own_design',images:['https://example.org/foto-propria.jpg'],stock:3,grams:52,hours:2.5,price:39.9,packaging:1.2,extras:3,priceConfig:{filamentKg:80}});
  assert.equal(p.status,201);const id=p.data.id;
  let pub=await publicProducts({env:env(db),request:new Request('http://localhost/api/products')});const publicList=(await pub.json()).products;assert.equal(publicList.length,1);assert.equal(publicList[0].stock,3);assert.equal(publicList[0].images[0],'https://example.org/foto-propria.jpg');
  assert.equal((await db.prepare("SELECT value FROM settings WHERE key='brand'").first()).value,'Kardlottgeek');
  const quote=await call(db,'quotes','POST',{title:'Halloween',input:{grams:52,hours:2.5},costs:{marketplacePercent:20}});assert.equal(quote.status,201);
  assert.equal((await call(db,'quotes')).data.quotes.length,1);
  const first=await call(db,'sales','POST',{productId:id,channel:'shopee',externalOrder:'ORDER-123',quantity:2,gross:79.8,fee:17,shipping:5});assert.equal(first.status,201);assert.equal((await call(db,'products')).data.products[0].stock,1);
  const duplicate=await call(db,'sales','POST',{productId:id,channel:'shopee',externalOrder:'ORDER-123',quantity:1,gross:39.9});assert.equal(duplicate.status,409);
  const insufficient=await call(db,'sales','POST',{productId:id,quantity:2,gross:79.8});assert.equal(insufficient.status,409);
  const analytics=(await call(db,'analytics')).data;assert.equal(analytics.summary.orders,1);assert.equal(analytics.summary.units,2);assert.equal(analytics.summary.gross,79.8);
  assert.equal((await call(db,'sales')).data.sales.length,1);
  assert.equal((await call(db,'inventory')).data.history.length,2);
  const blog=await call(db,'blog','POST',{title:'Halloween seguro com velas LED',status:'published',excerpt:'Segurança no Halloween 3D.',body:'Apenas LED, sem chama.',cover:'/media/products/12345678-1234-1234-1234-123456789abc.png'});assert.equal(blog.status,201);assert.equal((await call(db,'blog')).data.posts[0].cover,'/media/products/12345678-1234-1234-1234-123456789abc.png');
  const denied=await admin({request:new Request('https://example.pages.dev/api/admin/sales'),env:{DB:db}});assert.equal(denied.status,401);
 }finally{db.close();}
});


test('catálogo unificado: afiliado publica sem preço/licença, próprio continua exigindo',async()=>{
 const db=memoryD1();try{
  const affiliate=await call(db,'products','POST',{name:'Filamento recomendado',productKind:'affiliate',status:'published',price:0,stock:9,images:['https://example.org/filamento.jpg'],purchaseUrl:'https://example.org/comprar',affiliateNetwork:'Marketplace'});
  assert.equal(affiliate.status,201,JSON.stringify(affiliate.data));
  const pub=await publicProducts({env:env(db),request:new Request('http://localhost/api/products')});
  const list=(await pub.json()).products;
  assert.equal(list.length,1);assert.equal(list[0].productKind,'affiliate');assert.equal(list[0].stock,0);
  assert.equal(list[0].purchaseUrl,'https://example.org/comprar');
  assert.match(list[0].affiliateDisclosure,/afiliado/i);
  const noLink=await call(db,'products','POST',{name:'Afiliado sem link',productKind:'affiliate',status:'published',images:['https://example.org/x.jpg']});
  assert.equal(noLink.status,400);
  const ownNoLicense=await call(db,'products','POST',{name:'Próprio sem licença',productKind:'own',status:'published',price:49.9,images:['https://example.org/y.jpg']});
  assert.equal(ownNoLicense.status,400);
 }finally{db.close();}
});


test('clientes e tarefas: CRUD seguro e contexto da IA',async()=>{
 const db=memoryD1();try{
  const customer=await call(db,'customers','POST',{name:'Cliente de teste',phone:'61999990000',email:'cliente@example.com',notes:'Preferência PETG'});
  assert.equal(customer.status,201,JSON.stringify(customer.data));
  const list=await call(db,'customers');assert.equal(list.data.customers.length,1);assert.equal(list.data.customers[0].name,'Cliente de teste');
  const badEmail=await call(db,'customers','POST',{name:'Inválido',email:'não-é-email'});assert.equal(badEmail.status,400);
  const task=await call(db,'tasks','POST',{title:'Preparar lote PETG',priority:'high',dueDate:'2026-11-15'});
  assert.equal(task.status,201);
  const tasks=await call(db,'tasks');assert.equal(tasks.data.tasks.length,1);assert.equal(tasks.data.tasks[0].priority,'high');
  const invalidDate=await call(db,'tasks','POST',{title:'Data inválida',dueDate:'2026-99-99'});assert.equal(invalidDate.status,400);
  const done=await call(db,'tasks/'+task.data.id,'PUT',{title:'Preparar lote PETG',status:'done',priority:'high'});
  assert.equal(done.status,200);assert.equal((await call(db,'tasks')).data.tasks[0].status,'done');

  const archived=await call(db,'customers/'+customer.data.id,'DELETE');assert.equal(archived.status,200);
  assert.equal((await call(db,'customers')).data.customers[0].status,'inactive');
 }finally{db.close();}
});


test('script do painel administrativo possui sintaxe JavaScript válida',()=>{
 const result=spawnSync(process.execPath,['--check','assets/admin.js'],{encoding:'utf8'});
 assert.equal(result.status,0, result.stderr||result.stdout||'Falha ao validar assets/admin.js');
});

test('assistente: contexto inclui clientes, tarefas e desempenho de vendas por produto',async()=>{
 const db=memoryD1();try{
  const product=await call(db,'products','POST',{name:'Suporte PETG',status:'draft',stock:5,grams:80,hours:2,price:20});
  assert.equal(product.status,201);
  const sale=await call(db,'sales','POST',{productId:product.data.id,channel:'whatsapp',quantity:2,gross:40,fee:0,shipping:0,other:0,soldAt:'2026-11-01'});
  assert.equal(sale.status,201,JSON.stringify(sale.data));
  const customer=await call(db,'customers','POST',{name:'Cliente privado',phone:'61999990000'});
  assert.equal(customer.status,201);
  const task=await call(db,'tasks','POST',{title:'Embalar pedidos',priority:'high'});
  assert.equal(task.status,201);
  const response=await call(db,'assistant');
  assert.equal(response.status,200);
  assert.deepEqual(response.data.customers,{active:1,inactive:0,total:1});
  assert.equal(response.data.tasksSummary.pending,1);
  assert.equal(response.data.tasksSummary.byPriority.high,1);
  assert.equal(response.data.sales.orders,1);
  assert.equal(response.data.sales.byProduct[0].productName,'Suporte PETG');
  assert.equal(response.data.sales.byProduct[0].units,2);
  assert.equal(response.data.sales.recent[0].channel,'whatsapp');
  assert.equal(JSON.stringify(response.data).includes('Cliente privado'),false,'o contexto não deve expor dados pessoais dos clientes');
 }finally{db.close();}
});



test('vitrine pública: marca Kardlottgeek e disponibilidade por produto',async()=>{
 const db=memoryD1();try{
  await db.prepare("INSERT INTO products(id,slug,name,description,category,price_cents,stock,status,license_status,images_json) VALUES('p-public','sob-consulta','Peça sob encomenda','Descrição do produto','Decoração',4990,0,'published','own_design','[\"https://example.org/peca.jpg\"]')").run();
  assert.equal((await db.prepare("SELECT slug FROM products WHERE id='p-public'").first()).slug,'sob-consulta');
  db.prepare("UPDATE settings SET value='5561999990000' WHERE key='whatsapp'").run();
  const response=await publicProductPage({env:env(db),params:{slug:'sob-consulta'},request:new Request('https://loja.example/produto/sob-consulta')});
  const html=await response.text();
  assert.equal(response.status,200);
  assert.match(html,/<title>Peça sob encomenda · Kardlottgeek<\/title>/);
  assert.match(html,/Consulte disponibilidade e prazo de produção/);
  assert.match(html,/Consultar pelo WhatsApp/);
 }finally{db.close();}
});

test('script público da vitrine possui sintaxe JavaScript válida',()=>{
 const result=spawnSync(process.execPath,['--check','assets/store.js'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||result.stdout||'Falha ao validar assets/store.js');
});

test('secundários: afiliado fora de venda/estoque, 404 reais, settings e paginação',async()=>{
 const db=memoryD1();try{
  const affiliate=await call(db,'products','POST',{name:'Afiliado teste',productKind:'affiliate',status:'published',images:['https://example.org/a.jpg'],purchaseUrl:'https://example.org/comprar',affiliateNetwork:'Marketplace'});
  assert.equal(affiliate.status,201,JSON.stringify(affiliate.data));
  const own=await call(db,'products','POST',{name:'Próprio teste',status:'published',licenseStatus:'own_design',images:['https://example.org/b.jpg'],stock:2,price:30});
  assert.equal(own.status,201,JSON.stringify(own.data));

  assert.equal((await call(db,'sales','POST',{productId:affiliate.data.id,quantity:1,gross:30,unitCost:10})).status,409);
  assert.equal((await call(db,'inventory','POST',{productId:affiliate.data.id,delta:1})).status,409);
  assert.equal((await call(db,'products/inexistente','DELETE')).status,404);
  assert.equal((await call(db,'blog/inexistente','PUT',{title:'Sem artigo',body:'x'})).status,404);
  assert.equal((await call(db,'blog/inexistente','DELETE')).status,404);
  assert.equal((await call(db,'settings','PUT',{whatsapp:'123'})).status,400);
  assert.equal((await call(db,'settings','PUT',{visual_design:'invalido'})).status,400);
  assert.equal((await call(db,'settings','PUT',{season_event:'invalido'})).status,400);
  assert.equal((await call(db,'settings','PUT',{whatsapp:'5561999990000',visual_design:'space',season_event:'gamer'})).status,200);

  const page1=await publicProducts({env:env(db),request:new Request('http://localhost/api/products?limit=1&offset=0')});
  const data1=await page1.json();
  assert.equal(data1.total,2);assert.equal(data1.products.length,1);assert.equal(data1.hasMore,true);
  const page2=await publicProducts({env:env(db),request:new Request('http://localhost/api/products?limit=1&offset=1')});
  const data2=await page2.json();
  assert.equal(data2.products.length,1);assert.equal(data2.hasMore,false);
  assert.notEqual(data1.products[0].id,data2.products[0].id);

  const assistant=await call(db,'assistant');
  assert.equal(assistant.data.lowStock.some(p=>p.id===affiliate.data.id),false);
 }finally{db.close();}
});

test('página de afiliado não fala em pronta entrega nem mostra R$ 0,00',async()=>{
 const db=memoryD1();try{
  const image='["https://example.org/a.jpg"]';
  await db.prepare("INSERT INTO products(id,slug,name,description,category,price_cents,stock,status,license_status,images_json,product_kind,purchase_url,affiliate_network,affiliate_disclosure) VALUES('a1','recomendado','Recomendado','Descrição','Setup',0,0,'published','pending',?,'affiliate','https://example.org/comprar','Marketplace','Link de afiliado')").bind(image).run();
  await db.prepare("INSERT INTO products(id,slug,name,description,category,price_cents,stock,status,license_status,images_json,product_kind,purchase_url,affiliate_network,affiliate_disclosure) VALUES('a2','outro-recomendado','Outro recomendado','Descrição','Setup',0,0,'published','pending',?,'affiliate','https://example.org/outro','Marketplace','Link de afiliado')").bind(image).run();
  const response=await publicProductPage({env:env(db),params:{slug:'recomendado'},request:new Request('https://loja.example/produto/recomendado')});
  const html=await response.text();
  assert.equal(response.status,200);
  assert.match(html,/Produto recomendado/);
  assert.doesNotMatch(html,/pronta entrega|produzir uma nova unidade|R\$ 0,00/);
  assert.match(html,/Ver preço/);
 }finally{db.close();}
});


test('admin/blog: DELETE como a UI, custos padrão mesclados e artigo longo',async()=>{
 const db=memoryD1();try{
  const settings=(await call(db,'settings')).data.settings;
  const costs=JSON.parse(settings.default_costs);
  assert.equal(costs.shopeePercent,20);
  assert.equal(costs.shopeeUseTieredFixed,1);
  assert.equal(costs.mercadoLivrePercent,16);

  const product=await call(db,'products','POST',{name:'Arquivar teste',status:'draft',price:10});
  assert.equal(product.status,201);
  assert.equal((await call(db,'products/'+product.data.id,'DELETE',{})).status,200);
  assert.equal((await call(db,'products')).data.products[0].status,'archived');

  const noExcerpt=await call(db,'blog','POST',{title:'Sem resumo',status:'published',body:'Texto'});
  assert.equal(noExcerpt.status,400);
  const long=await call(db,'blog','POST',{title:'Artigo longo',excerpt:'Resumo do artigo longo.',status:'published',body:'á'.repeat(50000)});
  assert.equal(long.status,201,JSON.stringify(long.data));
  assert.equal((await call(db,'blog/'+long.data.id,'DELETE',{})).status,200);
 }finally{db.close();}
});


test('importação marketplace: prévia, rascunho e reimportação sem duplicar',async()=>{
 const db=memoryD1();try{
  const items=[{name:'Miniatura importada',price:'49,90',stock:5,sku:'MINI-01',externalUrl:'https://produto.mercadolivre.com.br/MLB-1234567890-miniatura',image:'https://example.org/mini.jpg'}];
  const preview=await call(db,'import','POST',{source:'mercadolivre',items,mode:'preview'});
  assert.equal(preview.status,200,JSON.stringify(preview.data));
  assert.deepEqual(preview.data.summary,{create:1,update:0,errors:0,publish:0});
  assert.equal((await call(db,'products')).data.products.length,0,'prévia não grava');

  const commit=await call(db,'import','POST',{source:'mercadolivre',items,mode:'commit'});
  assert.equal(commit.status,200,JSON.stringify(commit.data));
  assert.equal(commit.data.created,1);
  let products=(await call(db,'products')).data.products;
  assert.equal(products.length,1);
  assert.equal(products[0].status,'draft');
  assert.equal(products[0].source,'mercadolivre');
  assert.equal(products[0].externalId,'MLB1234567890');
  assert.equal(products[0].price,49.9);
  assert.equal(products[0].stock,5);

  const again=await call(db,'import','POST',{source:'mercadolivre',items:[{...items[0],price:'54,90',stock:3}],mode:'commit'});
  assert.equal(again.data.created,0);
  assert.equal(again.data.updated,1);
  products=(await call(db,'products')).data.products;
  assert.equal(products.length,1,'reimportação não duplica');
  assert.equal(products[0].price,54.9);
  assert.equal(products[0].stock,3);
 }finally{db.close();}
});


test('diagnóstico de configuração e exclusão de mídia',async()=>{
 const db=memoryD1();try{
  const diag=await call(db,'diagnostics');
  assert.equal(diag.status,200,JSON.stringify(diag.data));
  const byName=Object.fromEntries(diag.data.checks.map(c=>[c.name,c.ok]));
  assert.equal(byName['Banco D1 (DB)'],true);
  assert.equal(byName['Migration 0008 (importação)'],true);
  assert.equal(byName['Mídia R2 (MEDIA)'],false);

  const deleted=[];
  const mediaEnv={...env(db),MEDIA:{delete:async key=>deleted.push(key)}};
  const ok=await admin({request:request('media','DELETE',{url:'/media/products/12345678-1234-1234-1234-123456789abc.jpg'}),env:mediaEnv});
  assert.equal(ok.status,200);
  assert.deepEqual(deleted,['products/12345678-1234-1234-1234-123456789abc.jpg']);
  const bad=await admin({request:request('media','DELETE',{url:'/media/../segredo'}),env:mediaEnv});
  assert.equal(bad.status,400);
 }finally{db.close();}
});

test('importação afiliada publica direto e aparece no catálogo público',async()=>{
 const db=memoryD1();try{
  const items=[{name:'Achadinho geek',price:'29,90',externalUrl:'https://shopee.com.br/produto-i.111.222',image:'https://example.org/achadinho.jpg'}];
  const preview=await call(db,'import','POST',{source:'shopee',items,mode:'preview',kind:'affiliate',publish:true});
  assert.equal(preview.data.items[0].willPublish,true);
  const commit=await call(db,'import','POST',{source:'shopee',items,mode:'commit',kind:'affiliate',publish:true});
  assert.equal(commit.data.published,1);
  const products=(await call(db,'products')).data.products;
  assert.equal(products[0].status,'published');
  assert.equal(products[0].productKind,'affiliate');
  assert.match(products[0].purchaseUrl,/shopee/);
  const pub=await publicProducts({env:env(db),request:new Request('http://localhost/api/products')});
  assert.equal((await pub.json()).products.length,1);
 }finally{db.close();}
});
