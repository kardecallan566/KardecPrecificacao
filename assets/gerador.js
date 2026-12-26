// Gerador público de título e descrição de anúncio (Shopee / Mercado Livre)
(function(){
 const $=id=>document.getElementById(id);
 const val=id=>$(id).value.trim();
 function titles(){
  const p=val('g-produto'),b=val('g-beneficio'),m=val('g-material'),u=val('g-uso');
  if(!p)return[];
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  return [
   [p,b,u].filter(Boolean).join(' | '),
   [cap(p),m&&('em '+m),b].filter(Boolean).join(' – '),
   [p,u&&('para '+u),b].filter(Boolean).join(' | '),
  ].map(t=>t.slice(0,120));
 }
 function description(){
  const p=val('g-produto'),b=val('g-beneficio'),m=val('g-material'),u=val('g-uso'),d=val('g-dimensoes'),q=val('g-quantidade');
  if(!p)return'';
  return `${p}${b?' — '+b:''}.\n\n`+
   `✨ Destaques\n• ${b||'Qualidade e acabamento caprichado'}\n${m?'• Material: '+m+'\n':''}${u?'• Ideal para '+u+'\n':''}• Pronto para uso, direto da caixa\n\n`+
   (d?`📏 Medidas\n${d}\n\n`:'')+
   `📦 Conteúdo da embalagem\n• ${q||'1 unidade'} — ${p}\n\n`+
   `⚠️ Informações importantes\n• Confira as medidas antes de comprar\n• As cores podem variar levemente conforme a tela\n• Qualquer dúvida, chama no chat que respondemos rápido!`;
 }
 function render(){
  const out=$('g-resultado');const ts=titles();
  if(!ts.length){out.innerHTML='<p class="muted">Descreva o produto pra gerar títulos e descrição prontos pra colar no anúncio.</p>';return;}
  out.innerHTML='<h3>Títulos (até 120 caracteres)</h3>'+ts.map((t,i)=>`<div class="feature-row"><span>${t.replace(/</g,'&lt;')} <small class="muted">(${t.length})</small></span><button class="btn outline" type="button" data-copy="${i}">Copiar</button></div>`).join('')+
   `<h3>Descrição completa</h3><textarea id="g-desc" rows="14" readonly>${description().replace(/</g,'&lt;')}</textarea><button class="btn orange" type="button" id="g-copy-desc">Copiar descrição</button>`;
  out.querySelectorAll('[data-copy]').forEach(btn=>btn.addEventListener('click',()=>{navigator.clipboard?.writeText(ts[+btn.dataset.copy]);btn.textContent='Copiado ✓';}));
  $('g-copy-desc').addEventListener('click',e=>{navigator.clipboard?.writeText(description());e.target.textContent='Copiado ✓';});
 }
 ['g-produto','g-beneficio','g-material','g-uso','g-dimensoes','g-quantidade'].forEach(id=>$(id).addEventListener('input',render));
 render();
})();
