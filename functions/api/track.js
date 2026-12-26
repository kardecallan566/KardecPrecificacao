import {getDb} from '../../server/db.js';
// Registra visita pública (sem IP bruto: só hash diário anônimo p/ contar únicos)
export async function onRequestPost({env,request}){
 try{
  const db=getDb(env); if(!db)return new Response(null,{status:204});
  let body={}; try{body=await request.json();}catch{}
  const path=String(body.path||'/').slice(0,200);
  if(path.startsWith('/admin')||path.startsWith('/api'))return new Response(null,{status:204});
  const referrer=String(body.referrer||'').slice(0,200);
  const day=new Date().toISOString().slice(0,10);
  const seed=(request.headers.get('cf-connecting-ip')||'')+'|'+(request.headers.get('user-agent')||'')+'|'+day;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(seed));
  const visitor=[...new Uint8Array(digest)].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
  await db.prepare('CREATE TABLE IF NOT EXISTS pageviews (id TEXT PRIMARY KEY,path TEXT NOT NULL,referrer TEXT NOT NULL DEFAULT \'\',visitor TEXT NOT NULL DEFAULT \'\',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  await db.prepare('INSERT INTO pageviews(id,path,referrer,visitor) VALUES(?,?,?,?)')
    .bind(crypto.randomUUID(),path,referrer,visitor).run();
 }catch{}
 return new Response(null,{status:204});
}
