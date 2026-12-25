// Conexão oficial com o Mercado Livre (OAuth do próprio vendedor).
// Requer ML_CLIENT_ID e ML_CLIENT_SECRET nas variáveis do Pages e a
// migration 0009 aplicada. Tokens ficam criptografados no D1 (AES-GCM).
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

async function key(env){
 const secret=env.ML_TOKEN_KEY||env.ADMIN_SESSION_SECRET||env.ML_CLIENT_SECRET||'';
 const hash=await crypto.subtle.digest('SHA-256',enc.encode(secret));
 return crypto.subtle.importKey('raw',hash,'AES-GCM',false,['encrypt','decrypt']);
}
export async function encryptToken(env,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(env),enc.encode(value));
 return b64(iv)+'.'+b64(cipher);
}
export async function decryptToken(env,value){
 const [iv,cipher]=String(value||'').split('.');
 if(!iv||!cipher)return '';
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},await key(env),unb64(cipher));
 return dec.decode(plain);
}

export const mlConfigured=env=>Boolean(env.ML_CLIENT_ID&&env.ML_CLIENT_SECRET);
export function mlAuthUrl(env,origin,state){
 const params=new URLSearchParams({response_type:'code',client_id:env.ML_CLIENT_ID,redirect_uri:`${origin}/admin/mercadolivre/callback`,state});
 return `https://auth.mercadolivre.com.br/authorization?${params}`;
}
async function tokenRequest(env,origin,body){
 const response=await fetch('https://api.mercadolibre.com/oauth/token',{
  method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},
  body:new URLSearchParams({client_id:env.ML_CLIENT_ID,client_secret:env.ML_CLIENT_SECRET,...body}),
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Object.assign(new Error(data.message||'Mercado Livre recusou a autorização.'),{status:422});
 return data;
}
export async function saveConnection(env,db,data){
 const expires=new Date(Date.now()+(data.expires_in||21600)*1000).toISOString();
 await db.prepare(`INSERT INTO ml_connection(id,ml_user_id,access_token_enc,refresh_token_enc,expires_at,updated_at) VALUES(1,?,?,?,?,CURRENT_TIMESTAMP)
  ON CONFLICT(id) DO UPDATE SET ml_user_id=excluded.ml_user_id,access_token_enc=excluded.access_token_enc,refresh_token_enc=excluded.refresh_token_enc,expires_at=excluded.expires_at,updated_at=CURRENT_TIMESTAMP`)
  .bind(String(data.user_id||''),await encryptToken(env,data.access_token),await encryptToken(env,data.refresh_token||''),expires).run();
}
export async function exchangeCode(env,db,origin,code){
 const data=await tokenRequest(env,origin,{grant_type:'authorization_code',code,redirect_uri:`${origin}/admin/mercadolivre/callback`});
 await saveConnection(env,db,data);
 return data;
}
export async function validAccessToken(env,db,origin){
 const row=await db.prepare('SELECT * FROM ml_connection WHERE id=1').first();
 if(!row?.access_token_enc)return null;
 if(new Date(row.expires_at).getTime()>Date.now()+60000)return decryptToken(env,row.access_token_enc);
 const refresh=await decryptToken(env,row.refresh_token_enc);
 if(!refresh)return null;
 const data=await tokenRequest(env,origin,{grant_type:'refresh_token',refresh_token:refresh});
 await saveConnection(env,db,{...data,user_id:row.ml_user_id});
 return data.access_token;
}
export async function fetchMlItems(env,db,origin){
 const token=await validAccessToken(env,db,origin);
 if(!token)throw Object.assign(new Error('Mercado Livre ainda não conectado.'),{status:409});
 const row=await db.prepare('SELECT ml_user_id FROM ml_connection WHERE id=1').first();
 const headers={authorization:`Bearer ${token}`};
 const search=await fetch(`https://api.mercadolibre.com/users/${row.ml_user_id}/items/search?status=active&limit=100`,{headers});
 const found=await search.json().catch(()=>({}));
 if(!search.ok)throw Object.assign(new Error(found.message||'Falha ao listar anúncios do Mercado Livre.'),{status:422});
 const ids=(found.results||[]).slice(0,100);
 const items=[];
 for(let i=0;i<ids.length;i+=20){
  const batch=ids.slice(i,i+20);
  const detail=await fetch(`https://api.mercadolibre.com/items?ids=${batch.join(',')}`,{headers});
  const data=await detail.json().catch(()=>[]);
  for(const entry of Array.isArray(data)?data:[]){
   const item=entry.body||entry;
   if(!item?.id)continue;
   items.push({
    name:item.title||'',
    price:item.price||'',
    stock:item.available_quantity||0,
    externalUrl:item.permalink||'',
    externalId:item.id,
    image:item.pictures?.[0]?.secure_url||item.thumbnail||'',
    category:'Importados',
    description:'',
   });
  }
 }
 return items;
}
