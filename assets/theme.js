const designs=['cartoon','tech','space','retro','nature'],events=['none','halloween','christmas','valentine','easter','june','newyear','carnival','mothers','fathers','children','women','pride','spring','winter','blackfriday','birthday','gamer','anime','maker'];
function apply(s={}){document.documentElement.dataset.design=designs.includes(s.visual_design)?s.visual_design:'cartoon';document.documentElement.dataset.event=events.includes(s.season_event)?s.season_event:'none';}
const SYMBOLS={halloween:['🎃','🦇','👻','🕸️','🌕'],christmas:['❄️','🎄','⭐','🎁','⛄'],valentine:['💗','💖','🌹','💘','✨'],easter:['🐣','🌷','🥚','🐰','🌼'],june:['🎊','🌽','🔥','🎏','✨'],newyear:['✨','🥂','🎇','⭐','🍾'],carnival:['🎭','🎉','🎊','✨','🪅'],mothers:['🌷','💐','💗','🌸','✨'],fathers:['⚙️','🎁','⭐','🔧','✨'],children:['🧸','🎈','⭐','🎉','🪀'],women:['🌷','💜','🌸','✨','💐'],pride:['🌈','💜','💛','💚','✨'],spring:['🌸','🌷','🦋','🌼','✨'],winter:['❄️','☃️','⛄','✨','🧣'],blackfriday:['%','⚡','🏷️','✨','💥'],birthday:['🎂','🎈','🎉','🎁','✨'],gamer:['🎮','⚡','👾','⭐','🕹️'],anime:['🌸','⭐','✨','💖','🍡'],maker:['⚙️','🧩','🔩','✨','🛠️']};
function season(){
 const host=document.querySelector('#seasonLayer');if(!host)return;
 const event=document.documentElement.dataset.event;
 host.innerHTML='';host.dataset.active=event!=='none'?'true':'false';
 if(event==='none'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(event==='newyear'){fireworks(host);return;}
 const symbols=SYMBOLS[event]||['✦'];
 const up=event==='valentine'||event==='mothers'||event==='women';
 for(let i=0;i<42;i++){
  const s=document.createElement('span');
  s.textContent=symbols[i%symbols.length];
  s.className='season-particle'+(up?' rise':'');
  s.style.left=(Math.random()*100)+'vw';
  s.style.fontSize=(16+Math.random()*26)+'px';
  s.style.animationDuration=(8+Math.random()*10)+'s';
  s.style.animationDelay=(-Math.random()*14)+'s';
  s.style.opacity=(0.55+Math.random()*0.45).toFixed(2);
  host.appendChild(s);
 }
 const glow=document.createElement('div');glow.className='season-glow';host.appendChild(glow);
}
function fireworks(host){
 const canvas=document.createElement('canvas');canvas.className='season-canvas';host.appendChild(canvas);
 const ctx=canvas.getContext('2d');let W,H;const resize=()=>{W=canvas.width=innerWidth;H=canvas.height=innerHeight;};resize();addEventListener('resize',resize);
 const colors=['#ffd166','#ff5ca8','#35c9ff','#b8e64b','#b18cff','#ffffff'];
 let parts=[],rockets=[];
 function launch(){rockets.push({x:W*(0.15+Math.random()*0.7),y:H,vy:-(H*0.011+Math.random()*4),target:H*(0.15+Math.random()*0.35),color:colors[(Math.random()*colors.length)|0]});}
 function burst(r){for(let i=0;i<90;i++){const a=Math.random()*Math.PI*2,v=1.5+Math.random()*5.5;parts.push({x:r.x,y:r.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,color:r.color});}}
 let last=0;
 function frame(t){
  if(!document.body.contains(canvas))return;
  ctx.clearRect(0,0,W,H);
  if(t-last>650){launch();if(Math.random()<0.5)launch();last=t;}
  rockets=rockets.filter(r=>{r.y+=r.vy;ctx.fillStyle=r.color;ctx.beginPath();ctx.arc(r.x,r.y,3,0,7);ctx.fill();if(r.y<=r.target){burst(r);return false;}return true;});
  parts=parts.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=0.045;p.vx*=0.985;p.life-=0.011;ctx.globalAlpha=Math.max(p.life,0);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,7);ctx.fill();ctx.globalAlpha=1;return p.life>0;});
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
}
async function init(){try{const r=await fetch('/api/settings',{cache:'no-store'});if(r.ok)apply(await r.json());}catch{apply({})}season();}
init();
