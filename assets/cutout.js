// Remove fundo branco só quando a foto é claramente de fundo branco:
// borda majoritariamente branca e remoção limpa. Senão mantém a original.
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
     // faixas brancas (letterbox) viram transparentes, sem cortar a foto
     const full=ctx.getImageData(0,0,w,h),fp=full.data;
     const isW=i=>fp[i]>242&&fp[i+1]>242&&fp[i+2]>242;
     const rowWhite=y=>{let c=0;for(let x=0;x<w;x+=4)if(isW((y*w+x)*4))c++;return c/(w/4)>0.985;};
     const colWhite=x=>{let c=0;for(let y=0;y<h;y+=4)if(isW((y*w+x)*4))c++;return c/(h/4)>0.985;};
     let top=0,bottom=h-1,left=0,right=w-1;
     while(top<h*0.4&&rowWhite(top))top++;
     while(bottom>h*0.6&&rowWhite(bottom))bottom--;
     while(left<w*0.4&&colWhite(left))left++;
     while(right>w*0.6&&colWhite(right))right--;
     if(top>2||bottom<h-3||left>2||right<w-3){
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       if(y<top||y>bottom||x<left||x>right)fp[(y*w+x)*4+3]=0;
      }
      ctx.putImageData(full,0,0);
      return resolve(canvas.toDataURL('image/png'));
     }
     const data=full,px=data.data;
     const white=i=>px[i]>242&&px[i+1]>242&&px[i+2]>242;
     // a borda precisa ser quase toda branca (foto de fundo branco de verdade)
     let border=0,borderWhite=0;
     for(let x=0;x<w;x++){border+=2;if(white(x*4))borderWhite++;if(white(((h-1)*w+x)*4))borderWhite++;}
     for(let y=0;y<h;y++){border+=2;if(white(y*w*4))borderWhite++;if(white((y*w+w-1)*4))borderWhite++;}
     if(borderWhite/border<0.72)return resolve(null);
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
     const ratio=removed/(w*h);
     if(ratio<0.08||ratio>0.88)return resolve(null);
     // suaviza a borda do recorte (anti-serrilhado)
     for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const n=y*w+x;
      if(px[n*4+3]!==0&&(seen[n-1]||seen[n+1]||seen[n-w]||seen[n+w])){
       const i=n*4,lum=(px[i]+px[i+1]+px[i+2])/3;
       if(lum>205)px[i+3]=Math.round(255*(255-lum)/50);
      }
     }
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
 function scan(root){(root||document).querySelectorAll('img[data-remove-bg]').forEach(apply);}
 window.KLGCutout={scan};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>scan());
 else scan();
 new MutationObserver(()=>scan()).observe(document.documentElement,{childList:true,subtree:true});
})();
