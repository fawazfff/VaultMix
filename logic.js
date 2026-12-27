(function(root){
function normalize(weights){const t=weights.reduce((a,b)=>a+Math.max(0,b),0)||1;return weights.map(w=>Math.max(0,w)/t*100)}
function plan(amount,slots){ // slots: [{basket,weight}]
 const pct=normalize(slots.map(s=>s.weight));
 return slots.map((s,i)=>{const dollars=amount*pct[i]/100;const price=s.basket.valueUsd||null;
  return{name:s.basket.name,symbol:s.basket.symbol,address:s.basket.address,pct:pct[i],dollars,price,shares:price?dollars/price:null,legs:s.basket.legs.length}})}
function exposure(amount,slots){const p=plan(amount,slots);const map=new Map();
 slots.forEach((s,i)=>{s.basket.legs.forEach(l=>{const d=p[i].dollars*l.weightBps/10000;const cur=map.get(l.symbol)||{symbol:l.symbol,dollars:0,imageUrl:l.imageUrl||null};cur.dollars+=d;if(!cur.imageUrl)cur.imageUrl=l.imageUrl||null;map.set(l.symbol,cur)})});
 return[...map.values()].sort((a,b)=>b.dollars-a.dollars).map(x=>({...x,pct:amount?x.dollars/amount*100:0,dust:x.dollars<1}))}
function drift(portfolioValue,slots,currentWeights){const target=normalize(slots.map(s=>s.weight));const current=normalize(currentWeights);
 return slots.map((s,i)=>{const deltaPct=target[i]-current[i];const deltaDollars=portfolioValue*deltaPct/100;const price=s.basket.valueUsd||null;
  return{name:s.basket.name,symbol:s.basket.symbol,currentPct:current[i],targetPct:target[i],deltaPct,deltaDollars,deltaShares:price?deltaDollars/price:null,action:Math.abs(deltaDollars)<0.01?'hold':deltaDollars>0?'buy':'sell'}})}
function guard(mark,oracle,maxGapPct=1){if(!mark||!oracle)return{ok:false,gapPct:null,reason:'No live mark or oracle price. Rebalance refused until the guard can read both.'};
 const gapPct=Math.abs(mark-oracle)/oracle*100;const ok=gapPct<=maxGapPct;
 return{ok,gapPct,reason:ok?`Mark and oracle agree within ${gapPct.toFixed(2)}%. Rebalance allowed.`:`Mark and oracle disagree by ${gapPct.toFixed(2)}%, over the ${maxGapPct}% limit. Rebalance refused.`}}
function money(n){return '$'+Number(n).toFixed(2)}
const api={normalize,plan,exposure,drift,guard,money};
if(typeof module!=='undefined')module.exports=api;root.VaultMix=api;
})(typeof window!=='undefined'?window:globalThis);
