import {json,fail,bodyJson,boundedBody,guardAdminMutation,slugify,text,arr,productAdmin,settings} from '../../../server/http.js';
import {requireAdmin,attemptPasswordLogin,clearSessionCookie,passwordLoginConfigured} from '../../../server/auth.js';
import {calculateQuote,DEFAULT_COSTS,licenseAllowed} from '../../../server/pricing.js';
import {lookupModel} from '../../../server/makerworld.js';
import {normalizeSale} from '../../../server/sales.js';
import {normalizeImportBatch} from '../../../server/importer.js';
import {fetchProductPage} from '../../../server/product-page.js';
import {STARTER_POSTS} from '../../../server/blog-seed.js';
import {mlConfigured,mlAuthUrl,fetchMlItems} from '../../../server/mercadolivre.js';
import {siteOrigin} from '../../../server/seo.js';
import {getDb} from '../../../server/db.js';
const number=(v,name,min=0,max=1e7)=>{const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)throw Object.assign(new Error(`${name} inválido`),{status:400});return n};
const cents=(v,name)=>Math.round(number(v,name)*100);
const isUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'||u.protocol==='http:'}catch{return false}};
const mediaUrl=v=>/^\/media\/products\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp|mp4|webm)$/.test(v)||isUrl(v);
const link=v=>v&&isUrl(v)?text(v,1000):'';
const costConfig=v=>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw Object.assign(new Error('Custos devem ser objeto JSON'),{status:400});
 const out={};for(const [key,value] of Object.entries(v)){if(!Object.hasOwn(DEFAULT_COSTS,key))throw Object.assign(new Error(`Custo desconhecido: ${key}`),{status:400});out[key]=number(value,key)}
 calculateQuote({grams:1,hours:1},{...DEFAULT_COSTS,...out});return out;
};
function normalizeProduct(v){
 const name=text(v.name,140);if(!name)throw Object.assign(new Error('Nome do produto é obrigatório'),{status:400});
 const slug=slugify(v.slug||name);if(!slug)throw Object.assign(new Error('Slug inválido'),{status:400});
 const images=(Array.isArray(v.images)?v.images:[]).filter(x=>typeof x==='string'&&mediaUrl(x)).slice(0,12);
 const videos=(Array.isArray(v.videos)?v.videos:[]).filter(x=>typeof x==='string'&&mediaUrl(x)).slice(0,5);
 const source=link(v.sourceUrl),status=['draft','published','archived'].includes(v.status)?v.status:'draft';
 const productKind=['own','affiliate'].includes(v.productKind)?v.productKind:'own';
 const purchaseUrl=link(v.purchaseUrl),affiliateNetwork=text(v.affiliateNetwork,60),affiliateDisclosure=text(v.affiliateDisclosure||'Link de afiliado: podemos receber comissão pela compra.',300);
 const licenseStatus=['pending','approved','rejected','own_design'].includes(v.licenseStatus)?v.licenseStatus:'pending';
 const licenseReference=text(v.licenseReference,500);
 if(status==='published'){
  if(images.length<1)throw Object.assign(new Error('Adicione ao menos uma imagem antes de publicar'),{status:400});
  if(productKind==='own'&&!licenseAllowed(licenseStatus,licenseReference,source))throw Object.assign(new Error('Antes de publicar: registre licença comercial ou indique design próprio sem link externo.'),{status:400});
  if(productKind==='own'&&number(v.price,'Preço')<=0)throw Object.assign(new Error('Preço positivo é obrigatório'),{status:400});
  if(productKind==='affiliate'&&!purchaseUrl)throw Object.assign(new Error('Produto afiliado publicado precisa de URL de compra válida'),{status:400});
 }
 return {slug,name,description:text(v.description,8000),category:text(v.category||'Decoração',70),price_cents:cents(v.price??0,'Preço'),stock:productKind==='affiliate'?0:Math.floor(number(v.stock??0,'Estoque',0,100000)),status,product_kind:productKind,purchase_url:purchaseUrl,affiliate_network:affiliateNetwork,affiliate_disclosure:productKind==='affiliate'?affiliateDisclosure:'',source_url:source,profile_id:text(v.profileId,30),designer:text(v.designer,140),license_status:licenseStatus,license_reference:licenseReference,images_json:JSON.stringify(images),videos_json:JSON.stringify(videos),shopee_url:link(v.shopee),featured:v.featured?1:0,material:text(v.material||'PETG',30),grams:number(v.grams??0,'Gramas'),print_hours:number(v.hours??0,'Horas'),labor_minutes:number(v.laborMinutes??10,'Trabalho manual'),packaging_cents:cents(v.packaging??1.2,'Embalagem'),extras_cents:cents(v.extras??0,'Insumos'),price_config_json:JSON.stringify(costConfig(v.priceConfig||{}))};
}
function normalizePost(v){const title=text(v.title,180),slug=slugify(v.slug||title),excerpt=text(v.excerpt,350),body=text(v.body,50000),status=v.status==='published'?'published':'draft';if(!slug||!title)throw Object.assign(new Error('Título e slug obrigatórios'),{status:400});if(status==='published'&&(!excerpt||!body))throw Object.assign(new Error('Para publicar, preencha o resumo e o texto do artigo'),{status:400});if(v.cover&&!mediaUrl(v.cover))throw Object.assign(new Error('URL da capa inválida'),{status:400});return{title,slug,excerpt,body,cover_url:mediaUrl(v.cover)?text(v.cover,1000):'',tags_json:JSON.stringify(Array.isArray(v.tags)?v.tags.map(x=>text(x,40)).slice(0,8):[]),status};}
const dbReady=env=>getDb(env)?null:json({error:'Configure o D1 no Cloudflare antes de usar o painel.'},503);
const errorUnique=e=>String(e?.message||'').toLowerCase().includes('unique constraint');
async function updateProduct(db,id,v){let p=normalizeProduct(v);const old=await db.prepare('SELECT id,stock FROM products WHERE id=?').bind(id).first();if(!old)return json({error:'Produto não encontrado'},404);
 const cols=Object.keys(p);const query=`UPDATE products SET ${cols.map(x=>`${x}=?`).join(',')},updated_at=CURRENT_TIMESTAMP WHERE id=? AND stock=?`;
 const stmts=[db.prepare(query).bind(...Object.values(p),id,old.stock)];const delta=p.stock-old.stock;
 if(delta)stmts.push(db.prepare('INSERT INTO inventory_log(id,product_id,delta,reason) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),id,delta,'Ajuste no cadastro'));
 const result=await db.batch(stmts);
 if(result[0].meta.changes!==1)return json({error:'Estoque alterado por outra operação: atualize a lista e tente novamente'},409);
 return json({ok:true,id});}
export async function onRequest(context){
 const {request,env}=context;let path=new URL(request.url).pathname.replace(/^\/api\/admin\/?/,'').split('/').filter(Boolean);const method=request.method;
 if(path[0]==='login'&&method==='POST'){const rejected=guardAdminMutation(request);if(rejected)return rejected;
   const b=await bodyJson(request).catch(()=>({}));
   const result=await attemptPasswordLogin(request,env,b.password);
   if(result.error)return json({error:result.error},result.status);
   const response=json({ok:true});response.headers.set('set-cookie',result.cookie);return response;
 }
 if(path[0]==='logout'&&method==='POST'){const rejected=guardAdminMutation(request);if(rejected)return rejected;
   const response=json({ok:true});response.headers.set('set-cookie',clearSessionCookie());return response;
 }
 const auth=await requireAdmin(context);if(auth.error)return auth.error;const rejected=guardAdminMutation(request);if(rejected)return rejected;
 try{
  if(path[0]==='me'&&method==='GET')return json({email:auth.user.email});
  if(path[0]==='lookup'&&method==='POST'){const b=await bodyJson(request);return json(await lookupModel(String(b.url||'')));}
  if(path[0]==='quote'&&method==='POST'){const b=await bodyJson(request);return json(calculateQuote(b.input||{},b.costs||{}));}

  if(path[0]==='diagnostics'&&method==='GET'){
   const checks=[];
   const add=(name,ok,detail)=>checks.push({name,ok:!!ok,detail});
   add('Banco D1 (DB)',getDb(env),getDb(env)?'Binding configurado':'Configure o binding DB no Cloudflare Pages');
   add('Mídia R2 (MEDIA)',env.MEDIA,env.MEDIA?'Binding configurado':'Sem MEDIA, upload de fotos retorna 503');
   add('Domínio canônico (SITE_URL)',env.SITE_URL,env.SITE_URL?String(env.SITE_URL):'Defina SITE_URL para canonical/OG/sitemap usarem o domínio final');
   add('Login do painel',passwordLoginConfigured(env)||(env.CF_ACCESS_TEAM_DOMAIN&&env.CF_ACCESS_AUD&&env.ADMIN_EMAIL),passwordLoginConfigured(env)?'Senha de administrador configurada':'Defina ADMIN_PASSWORD (mínimo 12 caracteres) nas variáveis do Pages');
   if(getDb(env)){
    try{
     const cols=await getDb(env).prepare("SELECT name FROM pragma_table_info('products')").all();
     const names=new Set((cols.results||[]).map(r=>r.name));
     add('Migration 0006 (catálogo unificado)',names.has('product_kind'),'Sem ela, cadastrar produto falha');
     add('Migration 0008 (importação)',names.has('source')&&names.has('external_id'),'Sem ela, importar produtos falha');
     const mlTable=await getDb(env).prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ml_connection'").first().catch(()=>null);
     add('Migration 0009 (conexão ML)',mlTable,'Sem ela, a conexão com o Mercado Livre não salva');
     add('Chaves Mercado Livre',mlConfigured(env),mlConfigured(env)?'ML_CLIENT_ID/SECRET configurados':'Defina ML_CLIENT_ID e ML_CLIENT_SECRET nas variáveis do Pages quando a aplicação for aprovada');
     const counts=await getDb(env).prepare("SELECT (SELECT COUNT(*) FROM products) products,(SELECT COUNT(*) FROM posts) posts").first();
     add('Tabelas principais',true,`${counts.products} produtos · ${counts.posts} artigos`);
    }catch(e){add('Banco D1 acessível',false,'Erro ao consultar o D1: aplique as migrations 0001 a 0008');}
   }
   return json({ok:checks.every(c=>c.ok),checks});
  }
  const missing=dbReady(env);if(missing)return missing;const db=getDb(env);
  if(path[0]==='settings'){
   if(method==='GET'){const current=await settings(db);let costs={};try{costs=JSON.parse(current.default_costs||'{}')}catch{}current.default_costs=JSON.stringify({...DEFAULT_COSTS,...costs});return json({settings:current});}
   if(method==='PUT'){const b=await bodyJson(request);const keys=['brand','tagline','shopee_url','whatsapp','instagram','tiktok','youtube','default_costs','visual_design','season_event','promo_text','promo_link'];const statements=[];for(const k of keys){if(b[k]===undefined)continue;let value=k==='default_costs'?JSON.stringify({...DEFAULT_COSTS,...costConfig(b[k])}):text(b[k],500);if(k.endsWith('_url')||['instagram','tiktok','youtube'].includes(k)){if(value&&!isUrl(value))throw Object.assign(new Error(`URL inválida: ${k}`),{status:400})}if(k==='whatsapp'&&value&&!/^\d{10,15}$/.test(value.replace(/\D/g,'')))throw Object.assign(new Error('WhatsApp inválido: informe DDI+DDD+número'),{status:400});if(k==='visual_design'&&!['cartoon','tech','space','retro','nature'].includes(value))throw Object.assign(new Error('Design visual inválido'),{status:400});if(k==='season_event'&&!['none','halloween','christmas','valentine','easter','june','newyear','carnival','mothers','fathers','children','women','pride','spring','winter','blackfriday','birthday','gamer','anime','maker'].includes(value))throw Object.assign(new Error('Evento sazonal inválido'),{status:400});statements.push(db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k,value));}if(statements.length)await db.batch(statements);return json({ok:true});}
  }
  if(path[0]==='products'){
   if(method==='GET'){const q=await db.prepare('SELECT * FROM products ORDER BY updated_at DESC LIMIT 300').all();return json({products:q.results.map(productAdmin)});}
   if(path[1]==='publish-ready'&&method==='POST'){
    const r=await db.prepare(`UPDATE products SET status='published',updated_at=CURRENT_TIMESTAMP
     WHERE status='draft' AND images_json<>'[]' AND images_json<>''
     AND ((product_kind='own' AND price_cents>0 AND license_status IN ('own_design','approved'))
       OR (product_kind='affiliate' AND purchase_url<>''))`).run();
    const left=await db.prepare("SELECT COUNT(*) total FROM products WHERE status='draft'").first();
    return json({ok:true,published:r.meta.changes||0,draftsLeft:left?.total||0});
   }
   if(method==='POST'){const p=normalizeProduct(await bodyJson(request));const id=crypto.randomUUID();const fields=['id',...Object.keys(p)];const insert=db.prepare(`INSERT INTO products(${fields.join(',')}) VALUES(${fields.map(()=>'?').join(',')})`).bind(id,...Object.values(p));const writes=[insert];if(p.stock)writes.push(db.prepare('INSERT INTO inventory_log(id,product_id,delta,reason) VALUES(?,?,?,?)').bind(crypto.randomUUID(),id,p.stock,'Estoque inicial'));await db.batch(writes);return json({ok:true,id},201);}
   if(path[1]&&method==='PUT')return await updateProduct(db,path[1],await bodyJson(request));
   if(path[1]&&method==='DELETE'){const r=await db.prepare("UPDATE products SET status='archived',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(path[1]).run();return r.meta.changes?json({ok:true}):json({error:'Produto não encontrado'},404);}
  }

  if(path[0]==='ml'&&path[1]==='status'&&method==='GET'){
   let connected=false;
   try{connected=Boolean((await db.prepare('SELECT ml_user_id FROM ml_connection WHERE id=1').first())?.ml_user_id);}catch{connected=false;}
   return json({ok:true,configured:mlConfigured(env),connected});
  }
  if(path[0]==='ml'&&path[1]==='connect'&&method==='POST'){
   if(!mlConfigured(env))return json({error:'Faltam ML_CLIENT_ID e ML_CLIENT_SECRET nas variáveis do Cloudflare Pages.'},409);
   return json({ok:true,url:mlAuthUrl(env,siteOrigin(env,request),crypto.randomUUID())});
  }
  if(path[0]==='ml'&&path[1]==='sync'&&method==='POST'){
   const items=await fetchMlItems(env,db,siteOrigin(env,request));
   const {items:normalized}=normalizeImportBatch({source:'mercadolivre',items});
   let created=0,updated=0;
   for(const item of normalized){
    const existing=await db.prepare("SELECT id FROM products WHERE source='mercadolivre' AND external_id=?").bind(item.externalId).first();
    const publishable=item.images.length>0&&item.priceCents>0;
    if(existing){
     await db.prepare("UPDATE products SET price_cents=?,stock=?,external_url=?,images_json=CASE WHEN ?<>'[]' THEN ? ELSE images_json END,license_status='own_design',status=CASE WHEN ?=1 THEN 'published' ELSE status END,last_synced_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(item.priceCents,item.stock,item.externalUrl,JSON.stringify(item.images),JSON.stringify(item.images),publishable?1:0,new Date().toISOString(),existing.id).run();
     updated++;
    }else{
     let slug=item.slug;
     if(await db.prepare('SELECT id FROM products WHERE slug=?').bind(slug).first())slug=slug+'-'+item.externalId.toLowerCase();
     await db.prepare(`INSERT INTO products(id,slug,name,description,category,price_cents,stock,status,license_status,images_json,source,external_id,external_url,last_synced_at,product_kind) VALUES(?,?,?,?,?,?,?,?,?,?,'mercadolivre',?,?,?,'own')`)
      .bind(crypto.randomUUID(),slug,item.name,item.description,item.category,item.priceCents,item.stock,publishable?'published':'draft','own_design',JSON.stringify(item.images),item.externalId,item.externalUrl,new Date().toISOString()).run();
     created++;
    }
   }
   return json({ok:true,created,updated,total:normalized.length});
  }
  if(path[0]==='import-url'&&method==='POST'){
   const b=await bodyJson(request);
   const result=await fetchProductPage(b.url);
   return json({ok:true,...result});
  }
  if(path[0]==='import'&&method==='POST'){
   const b=await bodyJson(request,524288);
   const {source,items,errors}=normalizeImportBatch(b);
   const commit=b.mode==='commit';
   const kind=b.kind==='affiliate'?'affiliate':'own';
   const publish=b.publish===true;
   const network=source==='mercadolivre'?'Mercado Livre':source==='shopee'?'Shopee':'Marketplace';
   const publishable=item=>publish&&item.images.length>0&&(kind==='affiliate'?!!item.externalUrl:item.priceCents>0);
   const now=new Date().toISOString();
   const plan=[];
   for(const item of items){
    let existing=null;
    if(item.externalId)existing=await db.prepare('SELECT * FROM products WHERE source=? AND external_id=?').bind(source,item.externalId).first();
    if(!existing&&item.sku)existing=await db.prepare("SELECT * FROM products WHERE sku=? AND source IN (?, 'manual')").bind(item.sku,source).first();
    plan.push({item,existing});
   }
   const summary={create:plan.filter(x=>!x.existing).length,update:plan.filter(x=>x.existing).length,errors:errors.length,publish:plan.filter(x=>publishable(x.item)).length};
   if(!commit)return json({ok:true,mode:'preview',source,summary,errors,items:plan.map(({item,existing})=>({action:existing?'update':'create',name:item.name,externalId:item.externalId,sku:item.sku,price:item.priceCents/100,stock:item.stock,images:item.images.length,image:item.images[0]||'',willPublish:publishable(item),existingSlug:existing?.slug||null}))});
   let created=0,updated=0,published=0;
   for(const {item,existing} of plan){
    if(existing){
     const delta=item.stock-existing.stock;
     const statements=[db.prepare(`UPDATE products SET price_cents=CASE WHEN ?>0 THEN ? ELSE price_cents END,stock=?,external_url=CASE WHEN ?<>'' THEN ? ELSE external_url END,sku=CASE WHEN ?<>'' THEN ? ELSE sku END,images_json=CASE WHEN ?<>'[]' THEN ? ELSE images_json END,description=CASE WHEN description='' THEN ? ELSE description END,source=?,external_id=CASE WHEN ?<>'' THEN ? ELSE external_id END,product_kind=?,purchase_url=CASE WHEN ?<>'' THEN ? ELSE purchase_url END,affiliate_network=CASE WHEN ?='affiliate' THEN ? ELSE affiliate_network END,affiliate_disclosure=CASE WHEN ?='affiliate' AND affiliate_disclosure='' THEN 'Link de afiliado: podemos receber comissão pela compra.' ELSE affiliate_disclosure END,status=CASE WHEN ?=1 THEN 'published' ELSE status END,license_status=CASE WHEN ?='own' THEN 'own_design' ELSE license_status END,last_synced_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .bind(item.priceCents,item.priceCents,item.stock,item.externalUrl,item.externalUrl,item.sku,item.sku,JSON.stringify(item.images),JSON.stringify(item.images),item.description,source,item.externalId,item.externalId,kind,kind==='affiliate'?item.externalUrl:'',kind==='affiliate'?item.externalUrl:'',kind,network,kind,publishable(item)?1:0,kind,now,existing.id)];
     if(delta)statements.push(db.prepare('INSERT INTO inventory_log(id,product_id,delta,reason) VALUES(?,?,?,?)').bind(crypto.randomUUID(),existing.id,delta,'Importação '+source));
     await db.batch(statements);updated++;if(publishable(item))published++;
    }else{
     let slug=item.slug;
     if(await db.prepare('SELECT id FROM products WHERE slug=?').bind(slug).first())slug=slug+'-'+(item.externalId||item.sku||crypto.randomUUID().slice(0,8)).toLowerCase().replace(/[^a-z0-9]+/g,'-');
     const id=crypto.randomUUID();
     const statements=[db.prepare(`INSERT INTO products(id,slug,name,description,category,price_cents,stock,status,license_status,images_json,shopee_url,source,external_id,external_url,sku,last_synced_at,product_kind,purchase_url,affiliate_network,affiliate_disclosure) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id,slug,item.name,item.description,item.category,item.priceCents,kind==='affiliate'?0:item.stock,publishable(item)?'published':'draft',kind==='own'?'own_design':'pending',JSON.stringify(item.images),source==='shopee'?item.externalUrl:'',source,item.externalId,item.externalUrl,item.sku,now,kind,kind==='affiliate'?item.externalUrl:'',kind==='affiliate'?network:'',kind==='affiliate'?'Link de afiliado: podemos receber comissão pela compra.':'')];
     if(item.stock)statements.push(db.prepare('INSERT INTO inventory_log(id,product_id,delta,reason) VALUES(?,?,?,?)').bind(crypto.randomUUID(),id,item.stock,'Importação '+source));
     await db.batch(statements);created++;if(publishable(item))published++;
    }
   }
   return json({ok:true,mode:'commit',source,kind,created,updated,published,errors});
  }
  if(path[0]==='quotes'){
   if(method==='GET'){const q=await db.prepare('SELECT * FROM quotes ORDER BY created_at DESC LIMIT 60').all();return json({quotes:q.results.map(x=>({id:x.id,title:x.title,sourceUrl:x.source_url,input:JSON.parse(x.input_json),costs:JSON.parse(x.costs_json),result:JSON.parse(x.result_json),createdAt:x.created_at}))});}
   if(method==='POST'){
    const b=await bodyJson(request),title=text(b.title||'Orçamento',140),sourceUrl=link(b.sourceUrl);
    const costs={...DEFAULT_COSTS,...costConfig(b.costs||{})},q=calculateQuote(b.input||{},costs),id=crypto.randomUUID();
    await db.prepare('INSERT INTO quotes(id,title,source_url,input_json,costs_json,result_json) VALUES(?,?,?,?,?,?)').bind(id,title,sourceUrl,JSON.stringify(b.input),JSON.stringify(costs),JSON.stringify(q)).run();
    return json({id,quote:q},201);
   }
  }
  if(path[0]==='sales'){
   if(method==='GET'){
    const q=await db.prepare('SELECT s.*,p.name as product_name FROM sales s JOIN products p ON p.id=s.product_id ORDER BY s.sold_at DESC,s.created_at DESC LIMIT 500').all();
    return json({sales:q.results.map(x=>({id:x.id,channel:x.channel,externalOrder:x.external_order,productId:x.product_id,productName:x.product_name,quantity:x.quantity,gross:x.gross_cents/100,fee:x.fee_cents/100,shipping:x.seller_shipping_cents/100,other:x.other_cents/100,unitCost:x.unit_cost_cents/100,contribution:x.contribution_cents/100,soldAt:x.sold_at,note:x.note}))});
   }
   if(method==='POST'){
    const b=await bodyJson(request),product=await db.prepare('SELECT * FROM products WHERE id=?').bind(text(b.productId,80)).first();
    if(!product)return json({error:'Produto não encontrado'},404);
    if(product.status==='archived')return json({error:'Produto arquivado: reative antes de lançar vendas'},409);
    if(product.product_kind==='affiliate')return json({error:'Produto afiliado é recomendação de marketplace: não entra em estoque nem em vendas da loja'},409);
    const current=await settings(db);let defaults={};try{defaults=JSON.parse(current.default_costs||'{}')}catch{}
    const sale=normalizeSale(b,product,defaults);
    if(product.stock<sale.quantity)return json({error:'Estoque insuficiente; registre a produção antes da venda'},409);
    const id=crypto.randomUUID(),fields=['id',...Object.keys(sale)];
    // D1 batch é transacional. O trigger na migration 0002 impede estoque negativo sob concorrência.
    await db.batch([
     db.prepare(`INSERT INTO sales(${fields.join(',')}) VALUES(${fields.map(()=>'?').join(',')})`).bind(id,...Object.values(sale)),
     db.prepare('UPDATE products SET stock=stock-?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(sale.quantity,product.id),
     db.prepare('INSERT INTO inventory_log(id,product_id,delta,reason) VALUES(?,?,?,?)').bind(crypto.randomUUID(),product.id,-sale.quantity,`Venda ${sale.channel}${sale.external_order?' #'+sale.external_order:''}`)
    ]);
    return json({ok:true,id,contribution:sale.contribution_cents/100},201);
   }
  }
  if(path[0]==='analytics'&&method==='GET'){
   const q=await db.prepare('SELECT COUNT(*) orders_count,COALESCE(SUM(quantity),0) units,COALESCE(SUM(gross_cents),0) gross_cents,COALESCE(SUM(fee_cents),0) fee_cents,COALESCE(SUM(seller_shipping_cents+other_cents),0) extra_cents,COALESCE(SUM(unit_cost_cents*quantity),0) production_cents,COALESCE(SUM(contribution_cents),0) contribution_cents FROM sales').first();
   const months=await db.prepare("SELECT substr(sold_at,1,7) month,COUNT(*) orders_count,SUM(gross_cents) gross_cents,SUM(contribution_cents) contribution_cents FROM sales GROUP BY substr(sold_at,1,7) ORDER BY month DESC LIMIT 12").all();
   return json({summary:{orders:q.orders_count,units:q.units,gross:q.gross_cents/100,fees:q.fee_cents/100,extra:q.extra_cents/100,production:q.production_cents/100,contribution:q.contribution_cents/100},months:months.results.map(x=>({month:x.month,orders:x.orders_count,gross:x.gross_cents/100,contribution:x.contribution_cents/100}))});
  }
  if(path[0]==='inventory'){
   if(method==='GET'){const q=await db.prepare('SELECT l.id,l.product_id,p.name,l.delta,l.reason,l.created_at FROM inventory_log l JOIN products p ON p.id=l.product_id ORDER BY l.created_at DESC LIMIT 100').all();return json({history:q.results});}
   if(method==='POST'){const b=await bodyJson(request);const id=text(b.productId,70),delta=Number(b.delta);if(!Number.isInteger(delta)||!delta||Math.abs(delta)>100000)throw Object.assign(new Error('Informe um ajuste inteiro diferente de zero'),{status:400});const product=await db.prepare('SELECT stock,product_kind FROM products WHERE id=?').bind(id).first();if(!product)return json({error:'Produto não encontrado'},404);if(product.product_kind==='affiliate')return json({error:'Produto afiliado não tem estoque na loja'},409);if(product.stock+delta<0)return json({error:'Estoque insuficiente'},409);const result=await db.batch([db.prepare('UPDATE products SET stock=stock+?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND stock=? AND stock+?>=0').bind(delta,id,product.stock,delta),db.prepare('INSERT INTO inventory_log(id,product_id,delta,reason) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),id,delta,text(b.reason||'Ajuste manual',150))]);if(result[0].meta.changes!==1)return json({error:'Estoque mudou durante o ajuste; recarregue e tente novamente'},409);return json({ok:true,stock:product.stock+delta});}
  }
  if(path[0]==='customers'){
   if(method==='GET'){
    const q=await db.prepare('SELECT * FROM customers ORDER BY updated_at DESC LIMIT 500').all();
    return json({customers:q.results});
   }
   if(method==='POST'){
    const b=await bodyJson(request),name=text(b.name,140);
    if(!name)throw Object.assign(new Error('Nome do cliente é obrigatório'),{status:400});
    const id=crypto.randomUUID(),phone=text(b.phone,40),email=text(b.email,160),notes=text(b.notes,1000);
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Object.assign(new Error('E-mail inválido'),{status:400});
    await db.prepare('INSERT INTO customers(id,name,phone,email,notes) VALUES(?,?,?,?,?)').bind(id,name,phone,email,notes).run();
    return json({ok:true,id},201);
   }
   if(path[1]&&method==='PUT'){
    const b=await bodyJson(request),name=text(b.name,140);
    if(!name)throw Object.assign(new Error('Nome do cliente é obrigatório'),{status:400});
    const email=text(b.email,160);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Object.assign(new Error('E-mail inválido'),{status:400});
    const status=['active','inactive'].includes(b.status)?b.status:'active';
    const r=await db.prepare('UPDATE customers SET name=?,phone=?,email=?,notes=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(name,text(b.phone,40),email,text(b.notes,1000),status,path[1]).run();
    return r.meta.changes?json({ok:true}):json({error:'Cliente não encontrado'},404);
   }
   if(path[1]&&method==='DELETE'){
    const r=await db.prepare("UPDATE customers SET status='inactive',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(path[1]).run();
    return r.meta.changes?json({ok:true,archived:true}):json({error:'Cliente não encontrado'},404);
   }
  }
  if(path[0]==='tasks'){
   if(method==='GET'){
    const q=await db.prepare('SELECT * FROM tasks ORDER BY CASE status WHEN \'pending\' THEN 0 WHEN \'in_progress\' THEN 1 ELSE 2 END, CASE priority WHEN \'high\' THEN 0 WHEN \'normal\' THEN 1 ELSE 2 END, COALESCE(due_date,\'9999-12-31\'),updated_at DESC LIMIT 500').all();
    return json({tasks:q.results});
   }
   if(method==='POST'){
    const b=await bodyJson(request),title=text(b.title,180);
    if(!title)throw Object.assign(new Error('Título da tarefa é obrigatório'),{status:400});
    const status=['pending','in_progress','done','cancelled'].includes(b.status)?b.status:'pending';
    const priority=['low','normal','high'].includes(b.priority)?b.priority:'normal';
    const dueDate=b.dueDate?text(b.dueDate,10):null;
    if(dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||Number.isNaN(Date.parse(dueDate))||new Date(dueDate+'T00:00:00Z').toISOString().slice(0,10)!==dueDate))throw Object.assign(new Error('Data limite inválida'),{status:400});
    const id=crypto.randomUUID();
    await db.prepare('INSERT INTO tasks(id,title,description,status,priority,due_date,completed_at) VALUES(?,?,?,?,?,?,?)').bind(id,title,text(b.description,2000),status,priority,dueDate,status==='done'?new Date().toISOString():null).run();
    return json({ok:true,id},201);
   }
   if(path[1]&&method==='PUT'){
    const b=await bodyJson(request),title=text(b.title,180);
    if(!title)throw Object.assign(new Error('Título da tarefa é obrigatório'),{status:400});
    const status=['pending','in_progress','done','cancelled'].includes(b.status)?b.status:'pending';
    const priority=['low','normal','high'].includes(b.priority)?b.priority:'normal';
    const dueDate=b.dueDate?text(b.dueDate,10):null;
    if(dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||Number.isNaN(Date.parse(dueDate))||new Date(dueDate+'T00:00:00Z').toISOString().slice(0,10)!==dueDate))throw Object.assign(new Error('Data limite inválida'),{status:400});
    const r=await db.prepare("UPDATE tasks SET title=?,description=?,status=?,priority=?,due_date=?,updated_at=CURRENT_TIMESTAMP,completed_at=CASE WHEN ?='done' THEN COALESCE(completed_at,CURRENT_TIMESTAMP) ELSE NULL END WHERE id=?").bind(title,text(b.description,2000),status,priority,dueDate,status,path[1]).run();
    return r.meta.changes?json({ok:true}):json({error:'Tarefa não encontrada'},404);
   }
   if(path[1]&&method==='DELETE'){
    const r=await db.prepare('DELETE FROM tasks WHERE id=?').bind(path[1]).run();
    return r.meta.changes?json({ok:true}):json({error:'Tarefa não encontrada'},404);
   }
  }
  if(path[0]==='assistant'&&method==='GET'){
   const [products,tasks,summary,last30,channels,customers,taskSummary,salesByProduct,recentSales]=await Promise.all([
    db.prepare("SELECT id,name,price_cents,stock,status,product_kind FROM products WHERE status!='archived' ORDER BY updated_at DESC LIMIT 100").all(),
    db.prepare("SELECT id,title,status,priority,due_date FROM tasks WHERE status IN ('pending','in_progress') ORDER BY due_date LIMIT 100").all(),
    db.prepare('SELECT COUNT(*) orders,COALESCE(SUM(gross_cents),0) gross,COALESCE(SUM(contribution_cents),0) contribution FROM sales').first(),
    db.prepare("SELECT COUNT(*) orders,COALESCE(SUM(gross_cents),0) gross,COALESCE(SUM(contribution_cents),0) contribution FROM sales WHERE sold_at>=date('now','-30 days')").first(),
    db.prepare("SELECT channel,COUNT(*) orders,COALESCE(SUM(gross_cents),0) gross FROM sales GROUP BY channel ORDER BY gross DESC").all(),
    db.prepare("SELECT status,COUNT(*) count FROM customers GROUP BY status").all(),
    db.prepare("SELECT status,priority,COUNT(*) count FROM tasks GROUP BY status,priority").all(),
    db.prepare("SELECT p.id productId,p.name productName,COUNT(*) orders,COALESCE(SUM(s.quantity),0) units,COALESCE(SUM(s.gross_cents),0) gross,COALESCE(SUM(s.contribution_cents),0) contribution FROM sales s JOIN products p ON p.id=s.product_id GROUP BY p.id,p.name ORDER BY gross DESC LIMIT 20").all(),
    db.prepare("SELECT p.name productName,s.channel,s.quantity,s.gross_cents,s.contribution_cents,s.sold_at FROM sales s JOIN products p ON p.id=s.product_id ORDER BY s.sold_at DESC,s.created_at DESC LIMIT 20").all()
   ]);
   const productList=products.results.map(p=>({...p,price:p.price_cents/100}));
   const customerCounts={active:0,inactive:0,total:0};for(const row of customers.results){customerCounts[row.status]=row.count;customerCounts.total+=row.count;}
   const taskCounts={pending:0,in_progress:0,done:0,cancelled:0,byPriority:{low:0,normal:0,high:0}};for(const row of taskSummary.results){taskCounts[row.status]=(taskCounts[row.status]||0)+row.count;if(row.status==='pending'||row.status==='in_progress')taskCounts.byPriority[row.priority]+=row.count;}
   return json({products:productList,tasks:tasks.results,lowStock:productList.filter(p=>p.product_kind!=='affiliate'&&p.stock<=2),customers:customerCounts,tasksSummary:taskCounts,sales:{orders:summary.orders,gross:summary.gross/100,contribution:summary.contribution/100,last30Days:{orders:last30.orders,gross:last30.gross/100,contribution:last30.contribution/100},byChannel:channels.results.map(x=>({...x,gross:x.gross/100})),byProduct:salesByProduct.results.map(x=>({...x,gross:x.gross/100,contribution:x.contribution/100})),recent:recentSales.results.map(x=>({...x,gross:x.gross_cents/100,contribution:x.contribution_cents/100}))}});
  }
  if(path[0]==='visits'&&method==='GET'){
   const q=async(sql)=>{try{return (await db.prepare(sql).all()).results||[];}catch{return[];}};
   const one=async(sql)=>{try{return await db.prepare(sql).first()||{};}catch{return{};}};
   const [today,week,month,series,topPages,referrers,productsTotal,postsTotal]=await Promise.all([
    one("SELECT COUNT(*) views,COUNT(DISTINCT visitor) uniques FROM pageviews WHERE date(created_at)=date('now')"),
    one("SELECT COUNT(*) views,COUNT(DISTINCT visitor) uniques FROM pageviews WHERE created_at>=datetime('now','-7 days')"),
    one("SELECT COUNT(*) views,COUNT(DISTINCT visitor) uniques FROM pageviews WHERE created_at>=datetime('now','-30 days')"),
    q("SELECT date(created_at) day,COUNT(*) views,COUNT(DISTINCT visitor) uniques FROM pageviews WHERE created_at>=datetime('now','-14 days') GROUP BY day ORDER BY day"),
    q("SELECT path,COUNT(*) views FROM pageviews WHERE created_at>=datetime('now','-30 days') GROUP BY path ORDER BY views DESC LIMIT 8"),
    q("SELECT referrer,COUNT(*) views FROM pageviews WHERE created_at>=datetime('now','-30 days') AND referrer<>'' GROUP BY referrer ORDER BY views DESC LIMIT 6"),
    one("SELECT COUNT(*) total,SUM(status='published') published,SUM(stock) stock FROM products"),
    one("SELECT COUNT(*) total,SUM(status='published') published FROM posts"),
   ]);
   return json({today,week,month,series,topPages,referrers,products:productsTotal,posts:postsTotal});
  }
  if(path[0]==='blog'){
   if(method==='GET'){const q=await db.prepare('SELECT * FROM posts ORDER BY updated_at DESC LIMIT 200').all();return json({posts:q.results.map(p=>({id:p.id,slug:p.slug,title:p.title,excerpt:p.excerpt,body:p.body,cover:p.cover_url,tags:arr(p.tags_json),status:p.status,publishedAt:p.published_at}))});}
   if(path[1]==='seed'&&method==='POST'){
    let created=0;
    for(const post of STARTER_POSTS){
     const exists=await db.prepare('SELECT id,cover_url FROM posts WHERE slug=?').bind(post.slug).first();
     if(exists){if(post.cover&&!exists.cover_url)await db.prepare('UPDATE posts SET cover_url=? WHERE id=?').bind(post.cover,exists.id).run();continue;}
     await db.prepare('INSERT INTO posts(id,title,slug,excerpt,body,cover_url,tags_json,status,published_at) VALUES(?,?,?,?,?,?,?,?,NULL)')
      .bind(crypto.randomUUID(),post.title,post.slug,post.excerpt,post.body,post.cover||'',JSON.stringify(post.tags),'draft').run();
     created++;
    }
    return json({ok:true,created});
   }
   if(path[1]==='publish-ready'&&method==='POST'){
    for(const post of STARTER_POSTS)if(post.cover)await db.prepare("UPDATE posts SET cover_url=? WHERE slug=? AND (cover_url='' OR cover_url IS NULL)").bind(post.cover,post.slug).run();
    const r=await db.prepare("UPDATE posts SET status='published',published_at=COALESCE(published_at,?),updated_at=CURRENT_TIMESTAMP WHERE status='draft' AND excerpt<>'' AND body<>''").bind(new Date().toISOString()).run();
    return json({ok:true,published:r.meta.changes||0});
   }
   if(method==='POST'){const p=normalizePost(await bodyJson(request,262144));const id=crypto.randomUUID();await db.prepare('INSERT INTO posts(id,title,slug,excerpt,body,cover_url,tags_json,status,published_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,p.title,p.slug,p.excerpt,p.body,p.cover_url,p.tags_json,p.status,p.status==='published'?new Date().toISOString():null).run();return json({ok:true,id},201);}
   if(path[1]&&method==='PUT'){const p=normalizePost(await bodyJson(request,262144));const r=await db.prepare("UPDATE posts SET title=?,slug=?,excerpt=?,body=?,cover_url=?,tags_json=?,status=?,published_at=CASE WHEN ?='published' THEN COALESCE(published_at,?) ELSE NULL END,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(p.title,p.slug,p.excerpt,p.body,p.cover_url,p.tags_json,p.status,p.status,new Date().toISOString(),path[1]).run();return r.meta.changes?json({ok:true}):json({error:'Artigo não encontrado'},404);}
   if(path[1]&&method==='DELETE'){const r=await db.prepare('DELETE FROM posts WHERE id=?').bind(path[1]).run();return r.meta.changes?json({ok:true}):json({error:'Artigo não encontrado'},404);}
  }

  if(path[0]==='media'&&method==='DELETE'){
   if(!env.MEDIA)return json({error:'Configure o R2 MEDIA para excluir arquivos.'},503);
   const b=await bodyJson(request);
   const key=String(b.key||b.url||'').replace(/^\/media\//,'');
   if(!/^products\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp|mp4|webm)$/.test(key))return json({error:'Chave de mídia inválida'},400);
   await env.MEDIA.delete(key);
   return json({ok:true});
  }
  if(path[0]==='media'&&method==='POST'){
   if(!env.MEDIA)return json({error:'Configure o R2 MEDIA para enviar arquivos.'},503);
   const maxFile=20*1024*1024;const formLimit=maxFile+128*1024;
   const bytes=await boundedBody(request,formLimit);
   const sanitized=new Request(request.url,{method:'POST',headers:{'Content-Type':request.headers.get('content-type')},body:bytes});
   let form;try{form=await sanitized.formData()}catch{throw Object.assign(new Error('Multipart inválido'),{status:400})}const file=form.get('file');if(!file||typeof file.arrayBuffer!=='function')return json({error:'Arquivo obrigatório'},400);
   if(file.size>maxFile)return json({error:'Arquivo acima do limite de 20MB'},413);
   const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'};let ext=types[file.type];if(!ext)return json({error:'Envie JPEG, PNG, WebP, MP4 ou WebM'},415);
   const b=new Uint8Array(await file.arrayBuffer()),head=[...b.slice(0,12)];let valid=ext==='jpg'?head[0]===255&&head[1]===216:ext==='png'?head.slice(0,4).join(',')==='137,80,78,71':ext==='webp'?new TextDecoder().decode(b.slice(0,4))==='RIFF'&&new TextDecoder().decode(b.slice(8,12))==='WEBP':ext==='mp4'?new TextDecoder().decode(b.slice(4,8))==='ftyp':ext==='webm'?head.slice(0,4).join(',')==='26,69,223,163':false;
   if(!valid)return json({error:'Assinatura do arquivo não corresponde ao formato'},415);
   const key=`products/${crypto.randomUUID()}.${ext}`;await env.MEDIA.put(key,b,{httpMetadata:{contentType:file.type},customMetadata:{uploadedBy:auth.user.email}});return json({url:`/media/${key}`,bytes:file.size},201);
  }
  return json({error:'Rota não encontrada'},404);
 }catch(e){if(String(e.message).includes('invalid_published_product'))return json({error:'Produto publicado inválido: próprio exige preço, foto e licença; afiliado exige foto, URL de compra e aviso de afiliado'},400);if(String(e.message).includes('invalid_sale_totals'))return json({error:'Valores financeiros inconsistentes'},400);if(errorUnique(e))return json({error:path[0]==='sales'?'Pedido já registrado para este produto; não duplique a venda.':'Slug já cadastrado; use outro nome ou endereço'},409);if(/insufficient_stock|CHECK constraint failed:.*stock/i.test(String(e.message)))return json({error:'Estoque insuficiente'},409);return fail(e)}
}
