const API='https://api.montramarkets.xyz/api/composites?show=all&sort=held&limit=100';
const $=s=>document.querySelector(s);
let baskets=[],amount=50,slots=[],current=[50,30,20],guardData=null,guardAsset='ETH',guardLive=false,refocusSlot=null;
const COLORS=['#0057ff','#18c964','#ff6a1a','#7c4dff','#00a3a3','#e91e63','#f5a623','#2f9e44'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Only https image URLs from the catalogue may reach an <img src>: this
// blocks javascript:/data:/http downgrade URLs even if upstream is poisoned.
function safeImageUrl(u){try{const x=new URL(String(u||''));return x.protocol==='https:'&&!x.username&&!x.password?x.href:''}catch{return ''}}
const safeText=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const safeCount=v=>{const n=Number(v);return Number.isFinite(n)&&n>0?Math.min(1e9,Math.floor(n)):0};
// Image fallbacks without inline onerror handlers, so a strict CSP
// (script-src 'self', no unsafe-inline) can stay on.
document.addEventListener('error',e=>{const img=e.target;if(!(img instanceof HTMLImageElement))return;
 if(img.classList.contains('compicon')){const span=document.createElement('span');span.className='compicon';span.textContent=img.dataset.letter||'V';img.replaceWith(span)}
 else if(img.classList.contains('legicon'))img.style.display='none'},true);
const clampAmount=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>0?Math.min(100000,Math.max(1,n)):null};
function clearPrepare(){const el=$('#prepareout');if(el)el.textContent=''}
function setOn(selector,match){document.querySelectorAll(selector).forEach(x=>{const on=match(x);x.classList.toggle('on',on);x.setAttribute('aria-pressed',on?'true':'false')})}
function clearPreset(){setOn('[data-preset]',()=>false)}
async function fetchJson(url,timeoutMs,attempts=2){
 let last;
 for(let attempt=0;attempt<attempts;attempt++){
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),timeoutMs);
  try{
   const r=await fetch(url,{signal:ctl.signal,headers:{accept:'application/json'}});
   if(!r.ok){const e=new Error(String(r.status));e.status=r.status;throw e}
   return await r.json();
  }catch(e){last=e;
   // Retry only transient failures (network, timeout, 429, 5xx) with
   // backoff; a 4xx will not fix itself.
   const transient=!e.status||e.status===429||e.status>=500;
   if(!transient||attempt===attempts-1)throw e;
   await new Promise(r=>setTimeout(r,400*(attempt+1)+Math.random()*250));
  }finally{clearTimeout(t)}
 }
 throw last;
}
function icon(url,name){
 const label=String(name||'VaultMix');
 const letter=/[a-z0-9]/i.test(label.slice(0,1))?label.slice(0,1).toUpperCase():'V';
 const src=safeImageUrl(url);
 if(src)return `<img class="compicon" src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-letter="${letter}">`;
 return `<span class="compicon" style="background:${COLORS[(label.charCodeAt(0)||0)%8]}">${letter}</span>`;
}
function byName(name){return baskets.filter(b=>b.name===name).sort((a,b)=>b.legs.length-a.legs.length)[0]}
const PRESETS={steady:[['Bedrock',50],['Elon',30],['Megacap',20]],ai:[['AI Boom',40],['Artificial Inu',35],['Compute',25]],broad:[['Megacap',40],['Compute',30],['Bedrock',30]]};
function setPreset(key){
 if(baskets.length<3)return;
 setOn('[data-preset]',x=>x.dataset.preset===key);
 const used=new Set();
 slots=PRESETS[key].map(([n,w])=>{
  // If a preset basket ever leaves the catalogue, fall back to another
  // real basket instead of crashing the whole tool.
  let basket=byName(n);
  if(!basket||used.has(basket.address))basket=baskets.find(b=>!used.has(b.address));
  used.add(basket.address);
  return{basket,weight:w};
 });
 current=slots.map(s=>s.weight);clearPrepare();renderAll();
}
const SLOTCOLORS=['#2f7bff','#c6f542','#ff6a1a'];
function renderSlots(rebuild=true){
 if(slots.length!==3||slots.some(s=>!s.basket))return;
 const p=VaultMix.plan(amount,slots);
 const mb=$('#mixbar');if(mb)mb.innerHTML=p.map((x,i)=>`<i style="width:${x.pct}%;background:${SLOTCOLORS[i]}"></i>`).join('');
 if(!rebuild){
  document.querySelectorAll('#slots .slot').forEach((el,i)=>{
   el.querySelector('.pct').textContent=p[i].pct.toFixed(0)+'%';
   el.querySelector('.dollars').innerHTML=`<b>${VaultMix.money(p[i].dollars)} / week</b><br>${p[i].shares!==null?p[i].shares.toFixed(4)+' shares at '+VaultMix.money(p[i].price)+' each':'share price unavailable'}`;});
 }else{
 $('#slots').innerHTML=slots.map((s,i)=>`<div class="slot s${i}">
  <div class="slothead">${icon(s.basket.imageUrl,s.basket.name)}<div><b>${esc(s.basket.name)}</b><small>${s.basket.legs.length} legs inside, ${s.basket.holders??0} holders</small></div></div>
  <select data-slot="${i}" aria-label="Basket ${i+1}">${baskets.map(b=>`<option value="${esc(b.address)}" ${b.address===s.basket.address?'selected':''}>${esc(b.name)} (${esc(b.symbol)}, ${b.legs.length} legs, ${b.holders??0} holders)</option>`).join('')}</select>
  <div class="pct">${p[i].pct.toFixed(0)}%</div>
  <input type="range" min="0" max="100" value="${s.weight}" data-weight="${i}" aria-label="Allocation for ${esc(s.basket.name)}">
  <div class="dollars"><b>${VaultMix.money(p[i].dollars)} / week</b><br>${p[i].shares!==null?p[i].shares.toFixed(4)+' shares at '+VaultMix.money(p[i].price)+' each':'share price unavailable'}</div></div>`).join('');
 document.querySelectorAll('[data-slot]').forEach(el=>el.onchange=()=>{
  const i=+el.dataset.slot;const picked=baskets.find(b=>b.address===el.value);if(!picked)return;
  const other=slots.findIndex((s,j)=>j!==i&&s.basket.address===picked.address);
  // Same basket twice would give conflicting drift trades: swap instead.
  if(other>=0)slots[other].basket=slots[i].basket;
  slots[i].basket=picked;clearPreset();clearPrepare();refocusSlot=i;renderAll();
 });
 document.querySelectorAll('[data-weight]').forEach(el=>el.oninput=()=>{
  slots[+el.dataset.weight].weight=+el.value;clearPreset();clearPrepare();renderSlots(false)});
 if(refocusSlot!==null){const el=document.querySelector(`[data-slot="${refocusSlot}"]`);refocusSlot=null;if(el)el.focus()}
 }
 $('#planout').innerHTML=`<div class="verdict friendly" style="margin-top:16px"><div><h3>${VaultMix.money(amount)} every week, three baskets, one rule</h3>
 <p>${p.map(x=>`${esc(x.name)} ${VaultMix.money(x.dollars)}`).join(', ')}. Four weeks at this rule is ${VaultMix.money(amount*4)} split the same way. That is arithmetic, not a return promise.</p></div>
 <div class="facts"><div class="fact"><b>${slots.reduce((a,s)=>a+s.basket.legs.length,0)}</b><small>underlying legs in total</small></div>
 <div class="fact"><b>3</b><small>basket trades a week</small></div></div></div>`;
 const ex=VaultMix.exposure(amount,slots);
 const topPct=ex.length?ex[0].pct:0;
 $('#exposure').innerHTML=ex.map(x=>`<div class="exprow ${x.dust?'dust':''}">${safeImageUrl(x.imageUrl)?`<img class="legicon" src="${esc(safeImageUrl(x.imageUrl))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:`<span class="legicon" style="background:${COLORS[(x.symbol.charCodeAt(0)||0)%8]}">${esc(x.symbol.slice(0,2).toUpperCase())}</span>`}
 <div class="legname"><b>${esc(x.symbol)}</b>${x.dust?'<span class="dusttag">dust, under $1</span>':''}<div class="bar"><i style="width:${topPct>0?Math.max(3,x.pct/topPct*100):0}%"></i></div></div>
 <div class="legamt">${VaultMix.money(x.dollars)}<small style="display:block;color:#8a90a3;font-weight:600">${x.pct.toFixed(1)}% of weekly</small></div></div>`).join('');
 const dust=ex.filter(x=>x.dust);
 $('#dustnote').textContent=dust.length?`Small-money check: ${dust.length} underlying ${dust.length===1?'slice is':'slices are'} under $1 a week (${dust.map(d=>d.symbol+' '+VaultMix.money(d.dollars)).join(', ')}). Inside Composites that is fine. Copying these baskets leg by leg yourself, those would be dust trades.`:'Small-money check: every underlying slice clears $1 a week at this amount.';
 renderCurrents();renderDrift();syncUrl();
}
function renderCurrents(){
 const cur=VaultMix.normalize(current);
 $('#currents').innerHTML=slots.map((s,i)=>`<div class="current"><label>Today: ${esc(s.basket.name)} at ${cur[i].toFixed(0)}%</label>
 <input type="range" min="0" max="100" value="${current[i]}" data-current="${i}" aria-label="Current weight for ${esc(s.basket.name)}"></div>`).join('');
 document.querySelectorAll('[data-current]').forEach(el=>el.oninput=()=>{current[+el.dataset.current]=+el.value;clearPrepare();
 const cur=VaultMix.normalize(current);
 document.querySelectorAll('#currents .current label').forEach((lb,i)=>lb.textContent=`Today: ${slots[i].basket.name} at ${cur[i].toFixed(0)}%`);
 renderDrift()});
}
function vaultValue(){const v=parseFloat($('#pv').value);return Number.isFinite(v)&&v>0?Math.min(1e9,v):0}
function renderDrift(){
 if(slots.length!==3)return;
 const pv=vaultValue();const d=VaultMix.drift(pv,slots,current);
 $('#drift').innerHTML=d.map(x=>`<div class="driftrow"><div><b>${esc(x.name)}</b> <span style="color:#8a90a3">${x.currentPct.toFixed(0)}% today, ${x.targetPct.toFixed(0)}% target</span></div>
 <div><span class="tag ${x.action}">${x.action}</span> <b>${x.action==='hold'?'no trade':VaultMix.money(Math.abs(x.deltaDollars))}</b>${x.deltaShares!==null&&x.action!=='hold'?` <span style="color:#8a90a3">(${Math.abs(x.deltaShares).toFixed(4)} shares)</span>`:''}</div></div>`).join('')
 +(pv>0?'':'<p class="sub" style="margin-top:10px">Enter a vault value above $0 to size these trades in dollars and shares.</p>');
}
function syncUrl(){if(slots.length!==3)return;const u=new URL(location.href);u.searchParams.set('amount',amount);
 u.searchParams.set('mix',slots.map(s=>s.basket.address).join(','));u.searchParams.set('w',slots.map(s=>s.weight).join(','));
 history.replaceState(null,'',u)}
function renderAll(rebuild=true){renderSlots(rebuild)}
document.querySelectorAll('.amt').forEach(b=>b.onclick=()=>{amount=+b.dataset.amt;$('#custom').value='';setOn('.amt',x=>x===b);clearPrepare();renderSlots()});
$('#custom').addEventListener('input',e=>{
 const v=clampAmount(e.target.value);
 if(v!==null){
  if(parseFloat(e.target.value)>100000)e.target.value=100000;
  amount=v;setOn('.amt',()=>false);clearPrepare();renderSlots();
 }
});
$('#custom').addEventListener('change',e=>{
 // Never leave the box disagreeing with the plan: restore or clamp on blur.
 const v=clampAmount(e.target.value);
 if(v===null)e.target.value=[25,50,100].includes(amount)?'':amount;
 else e.target.value=v;
});
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>setPreset(b.dataset.preset));
$('#pv').addEventListener('input',()=>{clearPrepare();renderDrift()});
$('#pv').addEventListener('change',e=>{
 const v=parseFloat(e.target.value);
 if(Number.isFinite(v)&&v<0)e.target.value=0;else if(Number.isFinite(v)&&v>1e9)e.target.value=1e9;
});
document.querySelectorAll('[data-guard]').forEach(b=>b.onclick=()=>{if(!['ETH','SOL','HYPE'].includes(b.dataset.guard))return;guardAsset=b.dataset.guard;setOn('[data-guard]',x=>x===b);clearPrepare();renderGuard()});
function renderGuard(){
 if(!guardData){$('#guardout').innerHTML='<p class="sub">Fetching precompile prices.</p>';return}
 const a=guardData.assets&&guardData.assets[guardAsset];
 if(!a||!(a.mark>0)||!(a.oracle>0)){$('#guardout').innerHTML=`<div class="guardverdict no">The guard could not read ${guardAsset} mark and oracle prices, so rebalances are refused until it can. No prices, no rebalance.</div>`;return}
 const g=VaultMix.guard(a.mark,a.oracle,1);
 const when=guardData.fetchedAt?new Date(guardData.fetchedAt):null;
 const stamp=when&&!isNaN(when)?` ${guardLive?'Read live':'Last verified reading'} ${when.toISOString().replace('T',' ').slice(0,19)} UTC${guardData.cached?' (cached)':''}.`:'';
 $('#guardout').innerHTML=`<div class="guardgrid">
 <div class="gfact"><b>${VaultMix.money(a.mark)}</b><small>${guardAsset} mark, precompile 0806</small></div>
 <div class="gfact"><b>${VaultMix.money(a.oracle)}</b><small>${guardAsset} oracle, precompile 0807</small></div>
 <div class="gfact"><b>${a.bid>0?VaultMix.money(a.bid):'n/a'} / ${a.ask>0?VaultMix.money(a.ask):'none'}</b><small>best bid / ask, precompile 080e</small></div>
 <div class="gfact"><b>${g.gapPct.toFixed(2)}%</b><small>mark-oracle gap, limit 1%</small></div>
 <div class="gfact"><b>${guardData.l1Block?guardData.l1Block.toLocaleString():'n/a'}</b><small>HyperCore block, precompile 0809</small></div></div>
 <div class="guardverdict ${g.ok?'ok':'no'}">${g.ok?'Guard passes.':'Guard refuses.'} ${esc(g.reason)}${guardAsset==='HYPE'&&!g.ok?' The HYPE oracle on testnet alpha is stale. VaultMix would rather refuse than price a rebalance on it.':''}${guardLive?'':' This is the last verified reading, not a live one, so preparing a rebalance waits for a live read.'}</div>
 <p class="fine" style="margin-top:10px">${esc((guardData.source||'Elysium testnet alpha')+'.'+stamp)}</p>`;
}
$('#prepare').onclick=()=>{
 if(slots.length!==3||slots.some(s=>!s.basket)){$('#prepareout').textContent='The basket catalogue has not loaded, so there is no mix to prepare yet. Nothing was prepared.';return}
 if(!guardData){$('#prepareout').textContent='The guard is still reading precompile prices. Wait for the verdict above, then prepare. Nothing was prepared.';return}
 if(!guardLive){$('#prepareout').textContent='Rebalance refused for now: the guard panel is showing the last verified reading, not a live one. VaultMix only prepares a rebalance on live precompile prices. Your drift plan is still shown above.';return}
 const a=guardData.assets&&guardData.assets[guardAsset];
 const g=a?VaultMix.guard(a.mark,a.oracle,1):{ok:false,reason:'Guard prices unavailable.'};
 if(!g.ok){$('#prepareout').textContent=`Rebalance refused by the ${guardAsset} guard. ${g.reason} Your drift plan is still shown above. Nothing was prepared.`;return}
 const pv=vaultValue();
 if(pv<=0){$('#prepareout').textContent=`The ${guardAsset} guard passes (gap ${g.gapPct.toFixed(2)}%), but the vault value is $0, so there is nothing to size trades against. Enter what the vault is worth above.`;return}
 const trades=VaultMix.drift(pv,slots,current).filter(x=>x.action!=='hold');
 if(!trades.length){$('#prepareout').textContent=`The ${guardAsset} guard passes (gap ${g.gapPct.toFixed(2)}%, HyperCore block ${guardData.l1Block?guardData.l1Block.toLocaleString():'n/a'}) and your mix already matches your target weights. No trades needed.`;return}
 $('#prepareout').textContent=`Rebalance prepared under the ${guardAsset} guard (gap ${g.gapPct.toFixed(2)}%, HyperCore block ${guardData.l1Block?guardData.l1Block.toLocaleString():'n/a'}): `+
  trades.map(x=>`${x.action} ${VaultMix.money(Math.abs(x.deltaDollars))} of ${x.name}`).join(', ')+'. VaultMix prepares the plan. Signing stays with you.';
};
$('#copylink').onclick=async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent='Link copied'}catch{e.target.textContent='Copy failed, the link is in your address bar'}setTimeout(()=>e.target.textContent='Copy link to this mix',2600)};
// A basket only belongs in the planner if it is priced and its leg weights
// actually add up. The live catalogue contains at least one basket with no
// value and null leg weights; planning with it silently dropped its dollars
// from the exposure view.
function usableBaskets(data){
 if(!data||!Array.isArray(data.composites))return[];
 return data.composites.slice(0,200).map(b=>{
   if(!b||typeof b!=='object')return null;
   const valueUsd=Number(b.valueUsd??(b.value&&b.value.usd));
   return{name:safeText(b.name,80),symbol:safeText(b.symbol,24),address:safeText(b.address,128),
    holders:safeCount(b.holders),imageUrl:safeImageUrl(b.imageUrl),
    valueUsd:Number.isFinite(valueUsd)?valueUsd:0,
    legs:Array.isArray(b.legs)?b.legs.slice(0,100).map(l=>l&&typeof l==='object'?{
     symbol:safeText(l.symbol,24),weightBps:l.weightBps,imageUrl:safeImageUrl(l.imageUrl)}:null):[]};
  }).filter(b=>b&&b.name&&b.symbol&&b.address&&b.valueUsd>0&&b.valueUsd<=1e9&&b.legs.length&&
   b.legs.every(l=>l&&l.symbol&&typeof l.weightBps==='number'&&Number.isFinite(l.weightBps)&&l.weightBps>=0&&l.weightBps<=10000)&&
   Math.abs(b.legs.reduce((a,l)=>a+l.weightBps,0)-10000)<=1000);
}
(async()=>{
 let loaded=false;
 for(const [url,live,timeout,attempts] of [['/api/composites',true,12000,2],[API,true,12000,2],['snapshot.json',false,8000,1]]){
  try{
   const found=usableBaskets(await fetchJson(url,timeout,attempts));
   if(found.length>=3){baskets=found;loaded=true;
    $('#catcount').textContent=live?('Catalogue loaded: '+baskets.length+' Montra baskets, read live.'):('Catalogue snapshot loaded: '+baskets.length+' Montra baskets.');
    $('#livetag').textContent=(live?'Catalogue read live, ':'Catalogue from snapshot, ')+baskets.length+' Composites';
    break;
   }
  }catch(e){}
 }
 if(!loaded){
  $('#catcount').textContent='The basket catalogue could not be loaded.';
  $('#livetag').textContent='Catalogue unreachable';
  $('#slots').innerHTML='<p class="error">VaultMix could not load the Montra basket catalogue, live or snapshot. Check your connection and reload. No plan is shown rather than a made-up one.</p>';
 }else{
  const params=new URLSearchParams(location.search);
  const amt=clampAmount(params.get('amount'));
  if(amt!==null){amount=amt;setOn('.amt',x=>+x.dataset.amt===amt);if(![25,50,100].includes(amt))$('#custom').value=amt}
  const mix=(params.get('mix')||'').split(',').filter(Boolean);
  const w=(params.get('w')||'').split(',').map(v=>{const n=parseFloat(v);return Number.isFinite(n)?Math.min(100,Math.max(0,n)):33});
  if(mix.length===3&&new Set(mix).size===3&&mix.every(a=>baskets.find(b=>b.address===a))){
   slots=mix.map((a,i)=>({basket:baskets.find(b=>b.address===a),weight:Number.isFinite(w[i])?w[i]:33}));
   current=slots.map(s=>s.weight);clearPreset();renderSlots();
  }else setPreset('ai');
 }
 try{
  let g=null;
  try{g=await fetchJson('/api/guard',25000)}catch(e){}
  const liveOk=g&&g.assets&&Object.values(g.assets).some(a=>a&&a.mark>0&&a.oracle>0);
  if(liveOk){guardData=g;guardLive=true}
  else{
   guardData=await fetchJson('guard-snapshot.json',8000,1);guardLive=false;
   $('#guardsource').textContent='The live guard read is unavailable right now, so this panel shows the last verified precompile reading, labelled as such. Preparing a rebalance waits for a live read. Composites above are Montra mainnet catalogue baskets.';
  }
  renderGuard();
 }catch(e){guardData=null;$('#guardout').innerHTML='<div class="guardverdict no">Guard prices unavailable. Rebalances are refused until the guard can read them.</div>'}
})();
