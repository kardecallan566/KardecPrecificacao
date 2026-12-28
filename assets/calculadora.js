// Calculadora pública de preço: Shopee x Mercado Livre
(function(){
 const $=id=>document.getElementById(id);
 const fmt=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const num=id=>{const v=parseFloat(String($(id).value).replace(',','.'));return isFinite(v)&&v>0?v:0;};
 function fees(market,price){
  if(market==='shopee'){
   const percent=price<80?20:14;
   const fixed=price<9?price/2:price<80?4.50:price<100?16:price<200?20:26;
   return{percent,fixed,total:price*percent/100+fixed,label:percent+'% + taxa fixa por faixa (tabela out/2026)'};
  }
  const fixed=price<79?6.50:0;
  return{percent:14,fixed,total:price*0.14+fixed,label:'14% clássico (teto por categoria)'+(fixed?' + ~R$ 6,50 tarifa por unidade (abaixo de R$ 79, varia por peso)':'')};
 }
 function solve(market,cost,marginPct){
  // preço tal que: preço - taxas - custo = margem% do preço
  let price=(cost*1.5)+20;
  for(let i=0;i<60;i++){
   const f=fees(market,price);
   const next=(cost+f.fixed)/(1-f.percent/100-marginPct/100);
   if(Math.abs(next-price)<0.01){price=next;break;}
   price=next;
  }
  const f=fees(market,price);
  return{price,fees:f,profit:price-f.total-cost};
 }
 function render(){
  const cost=num('calc-custo')+num('calc-embalagem')+num('calc-frete');
  const margin=Math.min(80,num('calc-margem'));
  const out=$('calc-resultado');
  if(cost<=0){out.innerHTML='<p class="muted">Preencha o custo do produto pra ver o preço ideal nos dois marketplaces.</p>';return;}
  const card=(name,r)=>`<article class="calc-card"><h3>${name}</h3><div class="calc-price">${fmt(r.price)}</div>
   <div class="feature-row"><span>Taxas (${r.fees.label})</span><b>− ${fmt(r.fees.total)}</b></div>
   <div class="feature-row"><span>Seu custo total</span><b>− ${fmt(cost)}</b></div>
   <div class="feature-row"><span>Lucro por venda (${margin}%)</span><b class="calc-profit">${fmt(r.profit)}</b></div></article>`;
  out.innerHTML=card('Shopee',solve('shopee',cost,margin))+card('Mercado Livre',solve('ml',cost,margin))+
   '<p class="muted calc-note">Taxas de referência editáveis no painel da loja; confira a tabela vigente da sua conta antes de anunciar. Frete cobrado do comprador não entra aqui — só o que sai do seu bolso.</p>';
 }
 ['calc-custo','calc-embalagem','calc-frete','calc-margem'].forEach(id=>$(id).addEventListener('input',render));
 render();
})();
