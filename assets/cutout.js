// Remove o fundo branco das fotos de produto (vindas de link externo) direto
// no navegador: apaga o branco conectado às bordas e deixa transparente.
// Se algo falhar (CORS, rede), a foto original continua aparecendo.
(function(){
 const cache=new Map();
 function process(src){
  if(cache.has(src))return cache.get(src);
  const job=new Promise(resolve=>{
   const img=new Image();img.crossOrigin='anonymous';
   img.onload=()=>{
    try{
     const scale=Math.min(1,720/img.naturalWidth);
     const w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale);
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
     const ctx=canvas.getContext('2d',{willReadFrequently:true});
     ctx.drawImage(img,0,0,w,h);
     const data=ctx.getImageData(0,0,w,h),px=data.data;
     const white=i=>px[i]>235&&px[i+1]>235&&px[i+2]>235;
     const seen=new Uint8Array(w*h),stack=[];
     const push=(x,y)=>{const n=y*w+x;if(!seen[n]&&white(n*4)){seen[n]=1;stack.push(n);}};
     for(let x=0;x<w;x++){push(x,0);push(x,h-1);}
     for(let y=0;y<h;y++){push(0,y);push(w-1,y);}
     let removed=0;
     while(stack.length){
      const n=stack.pop();removed++;px[n*4+3]=0;
      const x=n%w,y=(n/w)|0;
      if(x>0)push(x-1,y);if(x<w-1)push(x+1,y);if(y>0)push(x,y-1);if(y<h-1)push(x,y+1);
     }
     if(removed<w*h*0.02)return resolve(null); // quase nada de branco: mantém original
     ctx.putImageData(data,0,0);
     resolve(canvas.toDataURL('image/png'));
    }catch(e){resolve(null);}
   };
   img.onerror=()=>resolve(null);
   img.src=src;
  });
  cache.set(src,job);return job;
 }
 async function apply(img){
  if(img.dataset.cutoutDone)return;img.dataset.cutoutDone='1';
  const out=await process(img.currentSrc||img.src);
  if(out){img.src=out;img.classList.add('cutout');}
 }
 function scan(root){
  (root||document).querySelectorAll('img[data-remove-bg]').forEach(apply);
 }
 window.KLGCutout={scan};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>scan());
 else scan();
 new MutationObserver(()=>scan()).observe(document.documentElement,{childList:true,subtree:true});
})();
