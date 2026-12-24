import {json} from './http.js';
const cache=new Map();
function decode64(s){const binary=atob(s.replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(binary,c=>c.charCodeAt(0));}
function parsePart(s){return JSON.parse(new TextDecoder().decode(decode64(s)));}
const SESSION_COOKIE='klg_admin_session';
const enc=new TextEncoder();
function b64url(bytes){let bin='';for(const b of bytes)bin+=String.fromCharCode(b);return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function sha256(text){return new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)));}
function timingSafeEqual(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;}
async function hmac(secret,message){
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(message)));
}
function sessionSecret(env){return env.ADMIN_SESSION_SECRET||env.ADMIN_PASSWORD||'';}
export function passwordLoginConfigured(env){return typeof env.ADMIN_PASSWORD==='string'&&env.ADMIN_PASSWORD.length>=12;}
export async function createSessionCookie(env){
 const exp=Math.floor(Date.now()/1000)+7*24*3600;
 const payload=`v1.${exp}`;
 const sig=b64url(await hmac(sessionSecret(env),payload));
 return `${SESSION_COOKIE}=${payload}.${sig}; Path=/; Max-Age=${7*24*3600}; HttpOnly; Secure; SameSite=Strict`;
}
export function clearSessionCookie(){return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;}
async function verifySessionCookie(request,env){
 if(!passwordLoginConfigured(env))return null;
 const cookie=request.headers.get('cookie')||'';
 const match=cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION_COOKIE+'='));
 if(!match)return null;
 const value=match.slice(SESSION_COOKIE.length+1);
 const parts=value.split('.');if(parts.length!==3||parts[0]!=='v1')return null;
 const exp=Number(parts[1]);if(!Number.isFinite(exp)||exp<=Math.floor(Date.now()/1000))return null;
 const expected=await hmac(sessionSecret(env),`v1.${parts[1]}`);
 let given;try{given=decode64(parts[2]);}catch{return null;}
 if(!timingSafeEqual(expected,given))return null;
 return {email:env.ADMIN_EMAIL||'admin',via:'password'};
}
const loginAttempts=new Map();
export async function attemptPasswordLogin(request,env,password){
 if(!passwordLoginConfigured(env))return {error:'Login por senha não configurado: defina ADMIN_PASSWORD (mínimo 12 caracteres) nas variáveis do Pages.',status:503};
 const ip=request.headers.get('cf-connecting-ip')||'unknown';
 const now=Date.now();
 const record=loginAttempts.get(ip);
 if(record&&record.until>now)return {error:'Muitas tentativas. Aguarde alguns minutos e tente de novo.',status:429};
 const [given,expected]=await Promise.all([sha256(String(password||'')),sha256(env.ADMIN_PASSWORD)]);
 if(!timingSafeEqual(given,expected)){
   const fails=(record&&record.until>now-15*60*1000?record.fails:0)+1;
   loginAttempts.set(ip,{fails,until:fails>=8?now+15*60*1000:now});
   await new Promise(r=>setTimeout(r,600));
   return {error:'Senha incorreta.',status:401};
 }
 loginAttempts.delete(ip);
 return {cookie:await createSessionCookie(env)};
}
export async function verifyAdmin(request,env){
 const session=await verifySessionCookie(request,env);
 if(session)return session;
 const reqUrl=new URL(request.url);
 const local=reqUrl.hostname==='localhost'||reqUrl.hostname==='127.0.0.1';
 const devToken=request.headers.get('X-Local-Admin-Token');
 if(local&&env.LOCAL_DEV==='true'&&env.LOCAL_DEV_TOKEN&&devToken===env.LOCAL_DEV_TOKEN)return {email:'local-admin',local:true};
 const token=request.headers.get('Cf-Access-Jwt-Assertion');
 if(!token||!env.CF_ACCESS_TEAM_DOMAIN||!env.CF_ACCESS_AUD||!env.ADMIN_EMAIL||token.length>12000)return null;
 const parts=token.split('.');if(parts.length!==3)return null;
 let head,payload;try{head=parsePart(parts[0]);payload=parsePart(parts[1]);}catch{return null;}
 const domain=String(env.CF_ACCESS_TEAM_DOMAIN).replace(/^https?:\/\//,'').replace(/\/$/,'');
 const iss=`https://${domain}`;const now=Math.floor(Date.now()/1000);
 if(head.alg!=='RS256'||(typeof head.kid!=='string'||!head.kid||head.kid.length>256)||payload.iss!==iss||!Array.isArray(payload.aud)||!payload.aud.includes(env.CF_ACCESS_AUD)||payload.type!=='app'||!Number.isFinite(payload.exp)||payload.exp<=now||!Number.isFinite(payload.iat)||payload.iat>now+60||payload.iat>payload.exp||(payload.nbf!==undefined&&(!Number.isFinite(payload.nbf)||payload.nbf>now+60))||typeof payload.email!=='string'||payload.email.trim().toLowerCase()!==String(env.ADMIN_EMAIL).trim().toLowerCase())return null;
 try{
   let jwks=cache.get(domain);if(!jwks||jwks.until<Date.now()){
     const response=await fetch(`${iss}/cdn-cgi/access/certs`,{signal:AbortSignal.timeout(4500)});
     if(!response.ok)return null;jwks={keys:(await response.json()).keys,until:Date.now()+300000};cache.set(domain,jwks);
   }
   const jwk=jwks.keys.find(k=>k.kid===head.kid&&k.kty==='RSA');if(!jwk)return null;
   const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
   const message=new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
   if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode64(parts[2]),message))return null;
   return {email:payload.email};
 }catch{return null;}
}
export async function requireAdmin(context){const user=await verifyAdmin(context.request,context.env);if(!user)return {error:json({error:'Acesso administrativo negado. Faça login com sua senha de administrador.'},401)};return {user};}
