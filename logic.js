(function(root){
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
function normalize(weights){
 const clean=weights.map(w=>Math.max(0,num(w)));
 const t=clean.reduce((a,b)=>a+b,0);
 // All-zero (or all-invalid) weights mean "no preference": split equally
 // instead of a 0% plan whose drift sells or buys the whole vault.
 if(t<=0)return clean.map(()=>clean.length?100/clean.length:0);
 return clean.map(w=>w/t*100);
}
function plan(amount,slots){ // slots: [{basket,weight}]
 const amt=Math.max(0,num(amount));
 const pct=normalize(slots.map(s=>s.weight));
 return slots.map((s,i)=>{const dollars=amt*pct[i]/100;
  const raw=s.basket?num(s.basket.valueUsd):0;const price=raw>0?raw:null;
  return{name:s.basket.name,symbol:s.basket.symbol,address:s.basket.address,pct:pct[i],dollars,price,shares:price?dollars/price:null,legs:s.basket.legs.length}})}
function exposure(amount,slots){const amt=Math.max(0,num(amount));const p=plan(amt,slots);const map=new Map();
 slots.forEach((s,i)=>{s.basket.legs.forEach(l=>{const w=num(l.weightBps);const d=w>0?p[i].dollars*w/10000:0;
  const cur=map.get(l.symbol)||{symbol:l.symbol,dollars:0,imageUrl:l.imageUrl||null};cur.dollars+=d;
  if(!cur.imageUrl)cur.imageUrl=l.imageUrl||null;map.set(l.symbol,cur)})});
 return[...map.values()].sort((a,b)=>b.dollars-a.dollars).map(x=>({...x,pct:amt?x.dollars/amt*100:0,dust:x.dollars<1}))}
function drift(portfolioValue,slots,currentWeights){
 const pv=Math.max(0,num(portfolioValue)); // a negative vault value must never invert buy/sell
 const target=normalize(slots.map(s=>s.weight));const current=normalize(currentWeights);
 return slots.map((s,i)=>{const deltaPct=target[i]-current[i];const deltaDollars=pv*deltaPct/100;
  const raw=s.basket?num(s.basket.valueUsd):0;const price=raw>0?raw:null;
  return{name:s.basket.name,symbol:s.basket.symbol,currentPct:current[i],targetPct:target[i],deltaPct,deltaDollars,
   deltaShares:price?deltaDollars/price:null,action:Math.abs(deltaDollars)<0.01?'hold':deltaDollars>0?'buy':'sell'}})}
function guard(mark,oracle,maxGapPct=1){
 const m=num(mark),o=num(oracle);
 if(m<=0||o<=0)return{ok:false,gapPct:null,reason:'No live mark or oracle price. Rebalance refused until the guard can read both.'};
 const gapPct=Math.abs(m-o)/o*100;const ok=gapPct<=maxGapPct;
 return{ok,gapPct,reason:ok?`Mark and oracle agree within ${gapPct.toFixed(2)}%. Rebalance allowed.`:`Mark and oracle disagree by ${gapPct.toFixed(2)}%, over the ${maxGapPct}% limit. Rebalance refused.`}}
function money(n){const v=num(n);const s=Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 return(v<0?'-$':'$')+s}
const api={normalize,plan,exposure,drift,guard,money};
if(typeof module!=='undefined')module.exports=api;root.VaultMix=api;
})(typeof window!=='undefined'?window:globalThis);
