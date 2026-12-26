const designs=['cartoon','tech','space','retro','nature'],events=['none','halloween','christmas','valentine','easter','june','newyear','carnival','mothers','fathers','children','women','pride','spring','winter','blackfriday','birthday','gamer','anime','maker'];
function apply(s={}){document.documentElement.dataset.design=designs.includes(s.visual_design)?s.visual_design:'cartoon';document.documentElement.dataset.event=events.includes(s.season_event)?s.season_event:'none';}
const SVG={
 santa:`<svg viewBox="0 0 320 90" fill="#0a0d16"><path d="M20 62q30 14 62 4l6-14h34l8 10q26 4 40-6l-4-8q-18 8-34 2l-6-16-10 2 4 12H86l-8 12q-30 8-58 2z"/><circle cx="118" cy="30" r="11"/><path d="M104 38q16-14 34-4l-4 12q-16-6-30 2z"/><path d="M170 52l34-8 4 6-34 8zM212 44l30-16 6 4-28 18z"/><ellipse cx="262" cy="34" rx="26" ry="13"/><path d="M282 28l18-14 4 4-14 16zM296 16l10-10M300 18l12-4" stroke="#0a0d16" stroke-width="4" fill="none"/><path d="M238 44l-6 16M252 46l2 16M272 44l8 14" stroke="#0a0d16" stroke-width="5"/></svg>`,
 snowman:`<svg viewBox="0 0 120 160"><circle cx="60" cy="118" r="38" fill="#f4f8ff" opacity=".92"/><circle cx="60" cy="66" r="27" fill="#fbfdff"/><circle cx="60" cy="32" r="19" fill="#fff"/><rect x="42" y="6" width="36" height="8" rx="3" fill="#20242e"/><rect x="48" y="-2" width="24" height="14" rx="3" fill="#20242e" transform="translate(0 4)"/><circle cx="53" cy="30" r="2.6" fill="#20242e"/><circle cx="67" cy="30" r="2.6" fill="#20242e"/><path d="M60 34l16 4-16 4z" fill="#ff8c42"/><path d="M38 52q22 10 44 0l-3 12q-19 8-38 0z" fill="#e63950"/><circle cx="60" cy="78" r="3.4" fill="#20242e"/><circle cx="60" cy="94" r="3.4" fill="#20242e"/><path d="M36 70L8 48M84 70l26-24" stroke="#7a4a21" stroke-width="5" stroke-linecap="round"/></svg>`,
 gift:`<svg viewBox="0 0 80 80"><rect x="12" y="30" width="56" height="42" rx="5" fill="#e63950"/><rect x="8" y="20" width="64" height="14" rx="4" fill="#c9184a"/><rect x="36" y="20" width="8" height="52" fill="#ffd166"/><path d="M40 20c-14 2-20-12-10-15 8-2 12 7 10 15zm0 0c14 2 20-12 10-15-8-2-12 7-10 15z" fill="none" stroke="#ffd166" stroke-width="5"/></svg>`,
 houses:`<svg viewBox="0 0 900 150" preserveAspectRatio="none"><path d="M0 150V96l70-34 70 34v54zM150 150V78l60-40 60 40v72zM300 150V102l80-38 80 38v48zM490 150V70l66-44 66 44v80zM650 150V98l74-36 74 36v52zM820 150V84l40-26 40 26v66z" fill="#0d1220"/><path d="M-6 98l76-40 76 40-10 8-66-34-66 34zM144 80l66-46 66 46-10 8-56-38-56 38zM294 104l86-44 86 44-10 8-76-38-76 38zM484 72l72-50 72 50-10 8-62-42-62 42zM644 100l80-42 80 42-10 8-70-36-70 36z" fill="#eaf2ff"/><g fill="#ffd166"><rect x="52" y="104" width="14" height="18"/><rect x="196" y="92" width="14" height="18"/><rect x="366" y="110" width="14" height="18"/><rect x="542" y="88" width="14" height="18"/><rect x="724" y="106" width="14" height="18"/></g></svg>`,
 pumpkin:`<svg viewBox="0 0 120 100"><ellipse cx="60" cy="58" rx="48" ry="38" fill="#f4841f"/><ellipse cx="60" cy="58" rx="30" ry="38" fill="#ff9f43"/><path d="M56 22q4-14 16-16-2 12-8 18z" fill="#3d7a2a"/><path d="M34 50l12-10 4 14zM86 50L74 40l-4 14z" fill="#2a1608"/><path d="M32 72q28 18 56 0l-8 12q-20 10-40 0z" fill="#2a1608"/><circle cx="60" cy="60" r="4" fill="#2a1608"/></svg>`,
 bat:`<svg viewBox="0 0 120 50" fill="#0a0d16"><path d="M60 22q-14-16-34-12 8 4 8 12-12-6-24 2 16 2 24 12 8-10 20-8 4 6 6 12 2-6 6-12 12-2 20 8 8-10 24-12-12-8-24-2 0-8 8-12-20-4-34 12z"/></svg>`,
 heart:`<svg viewBox="0 0 100 92"><path d="M50 84C20 60 6 42 6 26 6 12 17 4 29 4c9 0 17 5 21 13 4-8 12-13 21-13 12 0 23 8 23 22 0 16-14 34-44 58z" fill="#ff5c8a"/></svg>`,
 skyline:`<svg viewBox="0 0 900 140" preserveAspectRatio="none"><path d="M0 140V70h70v70zM80 140V40h60v100zM150 140V84h80v56zM240 140V26h54v114zM304 140V64h76v76zM390 140V46h62v94zM462 140V90h84v50zM556 140V34h58v106zM624 140V72h72v68zM706 140V50h60v90zM776 140V86h124v54z" fill="#0a0e1a"/><g fill="#ffd166" opacity=".9"><rect x="96" y="58" width="10" height="12"/><rect x="258" y="46" width="10" height="12"/><rect x="408" y="64" width="10" height="12"/><rect x="574" y="54" width="10" height="12"/><rect x="724" y="68" width="10" height="12"/><rect x="30" y="88" width="10" height="12"/><rect x="330" y="82" width="10" height="12"/></g></svg>`
};
function el(cls,html){const d=document.createElement('div');d.className=cls;if(html)d.innerHTML=html;return d;}
function snowCanvas(host,interactive=true){
 const canvas=document.createElement('canvas');canvas.className='season-canvas';host.appendChild(canvas);
 const ctx=canvas.getContext('2d');let W,H,flakes=[],pile=[];
 const resize=()=>{W=canvas.width=innerWidth;H=canvas.height=innerHeight;pile=new Array(Math.ceil(W/8)).fill(0);};
 resize();addEventListener('resize',resize);
 for(let i=0;i<170;i++)flakes.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*3.2,s:.5+Math.random()*1.6,ph:Math.random()*7});
 let mx=-999,my=-999;
 if(interactive){addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY;});addEventListener('pointerdown',e=>{mx=e.clientX;my=e.clientY;for(let i=0;i<pile.length;i++){const x=i*8;if(Math.abs(x-mx)<70)pile[i]=Math.max(0,pile[i]-14);}});}
 (function frame(t){
  if(!document.body.contains(canvas))return;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='rgba(255,255,255,.92)';
  for(const f of flakes){
   f.y+=f.s;f.x+=Math.sin(t/900+f.ph)*.5;
   const dx=f.x-mx,dy=f.y-my,d2=dx*dx+dy*dy;
   if(d2<8100){f.x+=dx/18;f.y+=dy/30;}
   if(f.y>H-6){const i=Math.min(pile.length-1,Math.max(0,(f.x/8)|0));pile[i]=Math.min(46,pile[i]+.55);f.y=-6;f.x=Math.random()*W;}
   ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,7);ctx.fill();
  }
  ctx.beginPath();ctx.moveTo(0,H);
  for(let i=0;i<pile.length;i++)ctx.lineTo(i*8,H-pile[i]);
  ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle='rgba(240,247,255,.96)';ctx.fill();
  requestAnimationFrame(frame);
 })(0);
}
function fireworks(host){
 const canvas=document.createElement('canvas');canvas.className='season-canvas';host.appendChild(canvas);
 const ctx=canvas.getContext('2d');let W,H;const resize=()=>{W=canvas.width=innerWidth;H=canvas.height=innerHeight;};resize();addEventListener('resize',resize);
 const colors=['#ffd166','#ff5ca8','#35c9ff','#b8e64b','#b18cff','#ffffff'];
 let parts=[],rockets=[],last=0;
 addEventListener('pointerdown',e=>burst({x:e.clientX,y:e.clientY,color:colors[(Math.random()*colors.length)|0]}));
 function burst(r){for(let i=0;i<110;i++){const a=Math.random()*Math.PI*2,v=1.5+Math.random()*6;parts.push({x:r.x,y:r.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,color:r.color});}}
 (function frame(t){
  if(!document.body.contains(canvas))return;
  ctx.clearRect(0,0,W,H);
  if(t-last>600){rockets.push({x:W*(.12+Math.random()*.76),y:H,vy:-(H*.011+Math.random()*4),target:H*(.14+Math.random()*.34),color:colors[(Math.random()*colors.length)|0]});last=t;}
  rockets=rockets.filter(r=>{r.y+=r.vy;ctx.fillStyle=r.color;ctx.beginPath();ctx.arc(r.x,r.y,3,0,7);ctx.fill();if(r.y<=r.target){burst(r);return false;}return true;});
  parts=parts.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.045;p.vx*=.985;p.life-=.011;ctx.globalAlpha=Math.max(p.life,0);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,7);ctx.fill();ctx.globalAlpha=1;return p.life>0;});
  requestAnimationFrame(frame);
 })(0);
}
function heartsCanvas(host){
 const canvas=document.createElement('canvas');canvas.className='season-canvas';host.appendChild(canvas);
 const ctx=canvas.getContext('2d');let W,H;const resize=()=>{W=canvas.width=innerWidth;H=canvas.height=innerHeight;};resize();addEventListener('resize',resize);
 const hearts=Array.from({length:46},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,s:8+Math.random()*20,v:.4+Math.random()*1.1,ph:Math.random()*7}));
 let mx=-999,my=-999;addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY;});
 (function frame(t){
  if(!document.body.contains(canvas))return;
  ctx.clearRect(0,0,W,H);
  for(const h of hearts){
   h.y-=h.v;h.x+=Math.sin(t/800+h.ph)*.7;
   const dx=h.x-mx,dy=h.y-my;if(dx*dx+dy*dy<10000){h.x+=dx/16;h.y+=dy/22;}
   if(h.y<-40){h.y=H+40;h.x=Math.random()*W;}
   ctx.save();ctx.translate(h.x,h.y);ctx.scale(h.s/50,h.s/50);ctx.globalAlpha=.75;
   ctx.fillStyle='#ff5c8a';ctx.beginPath();ctx.moveTo(0,26);ctx.bezierCurveTo(-30,2,-14,-24,0,-8);ctx.bezierCurveTo(14,-24,30,2,0,26);ctx.fill();ctx.restore();
  }
  requestAnimationFrame(frame);
 })(0);
}
function season(){
 const host=document.querySelector('#seasonLayer');if(!host)return;
 const event=document.documentElement.dataset.event;
 host.innerHTML='';host.dataset.active=event!=='none'?'true':'false';
 if(event==='none'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 host.appendChild(el('season-glow'));
 if(event==='christmas'||event==='winter'){
  host.appendChild(el('season-houses',SVG.houses));
  host.appendChild(el('season-santa',SVG.santa));
  host.appendChild(el('season-snowman',SVG.snowman));
  host.appendChild(el('season-gift g1',SVG.gift));
  host.appendChild(el('season-gift g2',SVG.gift));
  snowCanvas(host);
 }else if(event==='halloween'){
  host.appendChild(el('season-moon'));
  host.appendChild(el('season-houses dark',SVG.houses));
  for(let i=0;i<5;i++){const b=el('season-bat b'+(i+1),SVG.bat);host.appendChild(b);}
  host.appendChild(el('season-pumpkin p-left',SVG.pumpkin));
  host.appendChild(el('season-pumpkin p-right',SVG.pumpkin));
  host.appendChild(el('season-fog'));
 }else if(event==='valentine'||event==='mothers'||event==='women'){
  host.appendChild(el('season-heart-big h1',SVG.heart));
  host.appendChild(el('season-heart-big h2',SVG.heart));
  heartsCanvas(host);
 }else if(event==='newyear'){
  host.appendChild(el('season-skyline',SVG.skyline));
  fireworks(host);
 }else{
  const symbols={easter:'🌷',june:'🎊',carnival:'🎭',fathers:'⚙️',children:'🎈',pride:'🌈',spring:'🌸',blackfriday:'⚡',birthday:'🎂',gamer:'🎮',anime:'🌸',maker:'⚙️'};
  for(let i=0;i<36;i++){const s=el('season-particle',symbols[event]||'✦');s.style.left=Math.random()*100+'vw';s.style.fontSize=(16+Math.random()*24)+'px';s.style.animationDuration=(8+Math.random()*10)+'s';s.style.animationDelay=(-Math.random()*14)+'s';host.appendChild(s);}
 }
}
async function init(){try{const r=await fetch('/api/settings',{cache:'no-store'});if(r.ok)apply(await r.json());}catch{apply({})}season();}
init();
