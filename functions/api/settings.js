import {json,fail,settings} from '../../server/http.js';
import {getDb} from '../../server/db.js';
export async function onRequestGet({env}){try{if(!getDb(env))return json({error:'Banco não configurado'},503);const s=await settings(getDb(env));return json({brand:s.brand,tagline:s.tagline,shopee_url:s.shopee_url,whatsapp:s.whatsapp,instagram:s.instagram,tiktok:s.tiktok,youtube:s.youtube,visual_design:s.visual_design||'cartoon',season_event:s.season_event||'none',promo_text:s.promo_text||'',promo_link:s.promo_link||''});}catch(e){return fail(e)}}
