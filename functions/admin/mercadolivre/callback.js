import {getDb} from '../../../server/db.js';
import {siteOrigin} from '../../../server/seo.js';
import {exchangeCode,mlConfigured} from '../../../server/mercadolivre.js';

export async function onRequestGet({env,request}){
 const url=new URL(request.url);
 const code=url.searchParams.get('code');
 const back=(msg)=>new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Mercado Livre</title><body style="font-family:system-ui;background:#0b0e14;color:#eef2e4;display:grid;place-items:center;min-height:100vh"><main style="max-width:480px;padding:32px"><h1>Kardlottgeek</h1><p>${msg}</p><p><a style="color:#b8e64b" href="/admin/">Voltar ao painel</a></p></main>`,{headers:{'content-type':'text/html; charset=utf-8'}});
 if(!mlConfigured(env))return back('A conexão ainda não foi configurada (faltam as chaves da aplicação no Cloudflare).');
 if(!code)return back('Autorização cancelada ou sem código de retorno.');
 try{
  await exchangeCode(env,getDb(env),siteOrigin(env,request),code);
  return back('Mercado Livre conectado com sucesso. Volte ao painel e clique em sincronizar.');
 }catch(error){
  return back('Não foi possível concluir a conexão: '+(error.message||'erro desconhecido'));
 }
}
