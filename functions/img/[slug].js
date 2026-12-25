import {CUTOUTS} from '../../server/cutouts.js';
export function onRequestGet({params}){
 const slug=String(params.slug||'').replace(/\.webp$/,'');
 const b64=CUTOUTS[slug];
 if(!b64)return new Response('Não encontrado',{status:404});
 const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 return new Response(bytes,{headers:{'content-type':'image/webp','cache-control':'public, max-age=31536000, immutable'}});
}
