// Conta a visita (anônimo) pra alimentar o dashboard do painel
(function(){
 try{
  const payload=JSON.stringify({path:location.pathname,referrer:document.referrer?new URL(document.referrer).hostname:''});
  if(navigator.sendBeacon)navigator.sendBeacon('/api/track',new Blob([payload],{type:'application/json'}));
  else fetch('/api/track',{method:'POST',body:payload,headers:{'content-type':'application/json'},keepalive:true}).catch(()=>{});
 }catch(e){}
})();
