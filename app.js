const API='https://api.montramarkets.xyz/api/composites?show=all&sort=held&limit=100';
const $=s=>document.querySelector(s);
let baskets=[],amount=50,slots=[],current=[50,30,20],guardData=null,guardAsset='ETH';
const COLORS=['#0057ff','#18c964','#ff6a1a','#7c4dff','#00a3a3','#e91e63','#f5a623','#2f9e44'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function icon(url,name){return url?`<img class="compicon" src="${esc(url)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=\\'compicon\\'>${esc(name.slice(0,1))}</span>'">`:`<span class="compicon" style="background:${COLORS[(name.charCodeAt(0)||0)%8]}">${esc(name.slice(0,1).toUpperCase())}</span>`}
function byName(name){return baskets.filter(b=>b.name===name).sort((a,b)=>b.legs.length-a.legs.length)[0]}
const PRESETS={steady:[['Bedrock',50],['Elon',30],['Megacap',20]],ai:[['AI Boom',40],['Artificial Inu',35],['Compute',25]],broad:[['Megacap',40],['Compute',30],['Bedrock',30]]};
function setPreset(key){document.querySelectorAll('[data-preset]').forEach(x=>x.classList.toggle('on',x.dataset.preset===key));slots=PRESETS[key].map(([n,w])=>({basket:byName(n),weight:w}));current=slots.map(s=>s.weight);renderAll()}
const SLOTCOLORS=['#2f7bff','#c6f542','#ff6a1a'];
function renderSlots(rebuild=true){
 const p=VaultMix.plan(amount,slots);
 const mb=$('#mixbar');if(mb)mb.innerHTML=p.map((x,i)=>`<i style="width:${x.pct}%;background:${SLOTCOLORS[i]}"></i>`).join('');
 if(!rebuild){
  document.querySelectorAll('#slots .slot').forEach((el,i)=>{
   el.querySelector('.pct').textContent=p[i].pct.toFixed(0)+'%';
   el.querySelector('.dollars').innerHTML=`<b>${VaultMix.money(p[i].dollars)} / week</b><br>${p[i].shares!==null?p[i].shares.toFixed(4)+' shares at '+VaultMix.money(p[i].price)+' each':'share price unavailable'}`;});
 }else{
 $('#slots').innerHTML=slots.map((s,i)=>`<div class="slot s${i}">
  <div class="slothead">${icon(s.basket.imageUrl,s.basket.name)}<div><b>${esc(s.basket.name)}</b><small>${s.basket.legs.length} legs inside, ${s.basket.holders??0} holders</small></div></div>
  <select data-slot="${i}" aria-label="Basket ${i+1}">${baskets.map(b=>`<option value="${b.address}" ${b.address===s.basket.address?'selected':''}>${esc(b.name)} (${esc(b.symbol)}, ${b.legs.length} legs)</option>`).join('')}</select>
  <div class="pct">${p[i].pct.toFixed(0)}%</div>
  <input type="range" min="0" max="100" value="${s.weight}" data-weight="${i}" aria-label="Allocation for ${esc(s.basket.name)}">
  <div class="dollars"><b>${VaultMix.money(p[i].dollars)} / week</b><br>${p[i].shares!==null?p[i].shares.toFixed(4)+' shares at '+VaultMix.money(p[i].price)+' each':'share price unavailable'}</div></div>`).join('');
 document.querySelectorAll('[data-slot]').forEach(el=>el.onchange=()=>{slots[+el.dataset.slot].basket=baskets.find(b=>b.address===el.value);renderAll()});
 document.querySelectorAll('[data-weight]').forEach(el=>el.oninput=()=>{slots[+el.dataset.weight].weight=+el.value;renderSlots(false)});
 }
 $('#planout').innerHTML=`<div class="verdict friendly" style="margin-top:16px"><div><h3>${VaultMix.money(amount)} every week, three baskets, one rule</h3>
 <p>${p.map(x=>`${esc(x.name)} ${VaultMix.money(x.dollars)}`).join(', ')}. Four weeks at this rule is ${VaultMix.money(amount*4)} split the same way. That is arithmetic, not a return promise.</p></div>
 <div class="facts"><div class="fact"><b>${slots.reduce((a,s)=>a+s.basket.legs.length,0)}</b><small>legs under the hood</small></div>
 <div class="fact"><b>3</b><small>basket trades a week</small></div></div></div>`;
 const ex=VaultMix.exposure(amount,slots);
 $('#exposure').innerHTML=ex.slice(0,14).map(x=>`<div class="exprow ${x.dust?'dust':''}">${x.imageUrl?`<img class="legicon" src="${esc(x.imageUrl)}" alt="" loading="lazy" onerror="this.style.display='none'">`:`<span class="legicon" style="background:${COLORS[(x.symbol.charCodeAt(0)||0)%8]}">${esc(x.symbol.slice(0,2).toUpperCase())}</span>`}
 <div class="legname"><b>${esc(x.symbol)}</b>${x.dust?'<span class="dusttag">dust, under $1</span>':''}<div class="bar"><i style="width:${Math.max(3,x.pct/ex[0].pct*100)}%"></i></div></div>
 <div class="legamt">${VaultMix.money(x.dollars)}<small style="display:block;color:#8a90a3;font-weight:600">${x.pct.toFixed(1)}% of weekly</small></div></div>`).join('');
 const dust=ex.filter(x=>x.dust);
 $('#dustnote').textContent=dust.length?`Small-money check: ${dust.length} underlying ${dust.length===1?'slice is':'slices are'} under $1 a week (${dust.map(d=>d.symbol+' '+VaultMix.money(d.dollars)).join(', ')}). Inside Composites that is fine. Copying these baskets leg by leg yourself, those would be dust trades.`:'Small-money check: every underlying slice clears $1 a week at this amount.';
 renderCurrents();renderDrift();syncUrl();
}
function renderCurrents(){
 const cur=VaultMix.normalize(current);
 $('#currents').innerHTML=slots.map((s,i)=>`<div class="current"><label>Today: ${esc(s.basket.name)} at ${cur[i].toFixed(0)}%</label>
 <input type="range" min="0" max="100" value="${current[i]}" data-current="${i}" aria-label="Current weight for ${esc(s.basket.name)}"></div>`).join('');
 document.querySelectorAll('[data-current]').forEach(el=>el.oninput=()=>{current[+el.dataset.current]=+el.value;
 const cur=VaultMix.normalize(current);
 document.querySelectorAll('#currents .current label').forEach((lb,i)=>lb.textContent=`Today: ${slots[i].basket.name} at ${cur[i].toFixed(0)}%`);
 renderDrift()});
}
function renderDrift(){
 const pv=parseFloat($('#pv').value)||0;const d=VaultMix.drift(pv,slots,current);
 $('#drift').innerHTML=d.map(x=>`<div class="driftrow"><div><b>${esc(x.name)}</b> <span style="color:#8a90a3">${x.currentPct.toFixed(0)}% today, ${x.targetPct.toFixed(0)}% target</span></div>
 <div><span class="tag ${x.action}">${x.action}</span> <b>${x.action==='hold'?'no trade':VaultMix.money(Math.abs(x.deltaDollars))}</b>${x.deltaShares!==null&&x.action!=='hold'?` <span style="color:#8a90a3">(${Math.abs(x.deltaShares).toFixed(4)} shares)</span>`:''}</div></div>`).join('');
}
function syncUrl(){const u=new URL(location.href);u.searchParams.set('amount',amount);
 u.searchParams.set('mix',slots.map(s=>s.basket.address).join(','));u.searchParams.set('w',slots.map(s=>s.weight).join(','));
 history.replaceState(null,'',u)}
function renderAll(rebuild=true){renderSlots(rebuild)}
document.querySelectorAll('.amt').forEach(b=>b.onclick=()=>{amount=+b.dataset.amt;$('#custom').value='';document.querySelectorAll('.amt').forEach(x=>x.classList.toggle('on',x===b));renderSlots()});
$('#custom').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>0){amount=Math.min(v,100000);document.querySelectorAll('.amt').forEach(x=>x.classList.remove('on'));renderSlots()}});
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>setPreset(b.dataset.preset));
$('#pv').addEventListener('input',renderDrift);
document.querySelectorAll('[data-guard]').forEach(b=>b.onclick=()=>{guardAsset=b.dataset.guard;document.querySelectorAll('[data-guard]').forEach(x=>x.classList.toggle('on',x===b));renderGuard()});
function renderGuard(){
 if(!guardData)return;const a=guardData.assets[guardAsset];
 if(!a||!a.mark||!a.oracle){$('#guardout').innerHTML=`<div class="guardverdict no">The guard could not read ${guardAsset} mark and oracle prices, so rebalances are refused until it can. No prices, no rebalance.</div>`;return}
 const g=VaultMix.guard(a.mark,a.oracle,1);
 $('#guardout').innerHTML=`<div class="guardgrid">
 <div class="gfact"><b>${VaultMix.money(a.mark)}</b><small>${guardAsset} mark, precompile 0806</small></div>
 <div class="gfact"><b>${VaultMix.money(a.oracle)}</b><small>${guardAsset} oracle, precompile 0807</small></div>
 <div class="gfact"><b>${a.bid?VaultMix.money(a.bid):'n/a'} / ${a.ask?VaultMix.money(a.ask):'none'}</b><small>best bid / ask, precompile 080e</small></div>
 <div class="gfact"><b>${g.gapPct.toFixed(2)}%</b><small>mark-oracle gap, limit 1%</small></div>
 <div class="gfact"><b>${guardData.l1Block?guardData.l1Block.toLocaleString():'n/a'}</b><small>HyperCore block, precompile 0809</small></div></div>
 <div class="guardverdict ${g.ok?'ok':'no'}">${g.ok?'Guard passes.':'Guard refuses.'} ${esc(g.reason)}${guardAsset==='HYPE'&&!g.ok?' The HYPE oracle on testnet alpha is stale. VaultMix would rather refuse than price a rebalance on it.':''}</div>`;
}
$('#prepare').onclick=()=>{
 const a=guardData&&guardData.assets[guardAsset];const g=a?VaultMix.guard(a.mark,a.oracle,1):{ok:false,reason:'Guard prices unavailable.'};
 const pv=parseFloat($('#pv').value)||0;const d=VaultMix.drift(pv,slots,current);
 if(!g.ok){$('#prepareout').textContent=`Rebalance refused by the ${guardAsset} guard. ${g.reason} Your drift plan is still shown above. Nothing was prepared.`;return}
 $('#prepareout').textContent=`Rebalance prepared under the ${guardAsset} guard (gap ${g.gapPct.toFixed(2)}%, HyperCore block ${guardData.l1Block?guardData.l1Block.toLocaleString():'n/a'}): `+
  d.filter(x=>x.action!=='hold').map(x=>`${x.action} ${VaultMix.money(Math.abs(x.deltaDollars))} of ${x.name}`).join(', ')+'. VaultMix prepares the plan. Signing stays with you.';
};
$('#copylink').onclick=async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent='Link copied'}catch{e.target.textContent=location.href}setTimeout(()=>e.target.textContent='Copy link to this mix',2200)};
(async()=>{
 try{
  let d=null,live=true;
  for(const url of ['/api/composites',API]){try{const r=await fetch(url);if(r.ok){d=await r.json();if(d.composites)break}}catch(e){}}
  if(!d||!d.composites){const r=await fetch('snapshot.json');d=await r.json();live=false}
  baskets=(d.composites||[]).filter(b=>b.legs&&b.legs.length).map(b=>({...b,valueUsd:b.valueUsd??(b.value&&b.value.usd)}));
  $('#catcount').textContent=baskets.length+(live?' live Montra baskets':' baskets, catalogue snapshot');
  $('#livetag').textContent=(live?'Live: ':'Snapshot: ')+baskets.length+' Composites';
  const params=new URLSearchParams(location.search);const amt=parseFloat(params.get('amount'));
  if(amt>0){amount=amt;document.querySelectorAll('.amt').forEach(x=>x.classList.toggle('on',+x.dataset.amt===amt));if(![25,50,100].includes(amt))$('#custom').value=amt}
  const mix=(params.get('mix')||'').split(',').filter(Boolean);const w=(params.get('w')||'').split(',').map(Number);
  if(mix.length===3&&mix.every(a=>baskets.find(b=>b.address===a))){slots=mix.map((a,i)=>({basket:baskets.find(b=>b.address===a),weight:w[i]||33}));current=slots.map(s=>s.weight);renderSlots()}
  else setPreset('ai');
 }catch(e){$('#livetag').textContent='Catalogue unreachable'}
 try{
  let g=null;try{const r=await fetch('/api/guard');if(r.ok)g=await r.json()}catch(e){}
  if(!g||!g.assets){const r=await fetch('guard-snapshot.json');g=await r.json();
   $('#guardsource').textContent='Live guard fetch unavailable in this preview, so this panel shows the last verified precompile reading, labelled as such. On the deployed site it reads Elysium testnet alpha live. Composites are Montra mainnet catalogue baskets.';}
  guardData=g;renderGuard();
 }catch(e){$('#guardout').innerHTML='<div class="guardverdict no">Guard prices unavailable. Rebalances are refused until the guard can read them.</div>'}
})();
