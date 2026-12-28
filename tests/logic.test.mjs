import test from 'node:test';import assert from 'node:assert';import {createRequire} from 'node:module';
const {plan,exposure,drift,guard,normalize,money}=createRequire(import.meta.url)('../logic.js');
const A={name:'A',symbol:'A',address:'0xa',valueUsd:10,legs:[{symbol:'X',weightBps:6000},{symbol:'Y',weightBps:4000}]};
const B={name:'B',symbol:'B',address:'0xb',valueUsd:50,legs:[{symbol:'Y',weightBps:5000},{symbol:'Z',weightBps:5000}]};
const C={name:'C',symbol:'C',address:'0xc',valueUsd:25,legs:[{symbol:'X',weightBps:10000}]};
test('weights normalize to 100',()=>assert.ok(Math.abs(normalize([2,1,1]).reduce((a,b)=>a+b)-100)<1e-9));
test('all-zero weights split equally, never a 0% plan',()=>{
  assert.deepEqual(normalize([0,0,0]).map(x=>Math.round(x*10)/10),[33.3,33.3,33.3]);
  const p=plan(90,[{basket:A,weight:0},{basket:B,weight:0},{basket:C,weight:0}]);
  assert.ok(p.every(x=>Math.abs(x.dollars-30)<1e-9));
});
test('negative and NaN weights are clamped',()=>{
  assert.deepEqual(normalize([-5,50,50]),[0,50,50]);
  assert.ok(normalize([NaN,NaN]).every(x=>x===50));
});
test('weekly plan dollars and exact shares',()=>{const p=plan(50,[{basket:A,weight:60},{basket:B,weight:40}]);assert.equal(p[0].dollars,30);assert.equal(p[0].shares,3);assert.equal(p[1].shares,0.4)});
test('plan with a zero weight keeps that basket at $0',()=>{
  const p=plan(50,[{basket:A,weight:60},{basket:B,weight:40},{basket:C,weight:0}]);
  assert.equal(p[2].pct,0);assert.equal(p[2].dollars,0);assert.equal(p[2].shares,0);
});
test('exposure unpacks and aggregates legs',()=>{const e=exposure(50,[{basket:A,weight:60},{basket:B,weight:40}]);assert.equal(e[0].symbol,'Y');assert.equal(e[0].dollars,22);assert.ok(Math.abs(e.reduce((a,x)=>a+x.dollars,0)-50)<1e-9)});
test('exposure survives null leg weights without NaN',()=>{
  const broken={name:'D',symbol:'D',address:'0xd',valueUsd:null,legs:[{symbol:'Q',weightBps:null}]};
  const e=exposure(50,[{basket:broken,weight:100}]);
  assert.equal(e[0].dollars,0);assert.ok(Number.isFinite(e[0].pct));
});
test('dust flag under $1 in exposure',()=>{const e=exposure(10,[{basket:A,weight:90},{basket:B,weight:10}]);assert.equal(e.find(x=>x.symbol==='Z').dust,true)});
test('drift trades when target changes',()=>{const d=drift(500,[{basket:A,weight:70},{basket:B,weight:30}],[50,50]);assert.equal(d[0].action,'buy');assert.equal(d[0].deltaDollars,100);assert.equal(d[1].action,'sell');assert.equal(d[1].deltaShares,-2)});
test('drift with all-zero current weights does not buy the whole vault twice',()=>{
  const d=drift(500,[{basket:A,weight:40},{basket:B,weight:35},{basket:C,weight:25}],[0,0,0]);
  assert.ok(Math.abs(d.reduce((a,x)=>a+x.deltaDollars,0))<1e-9);
});
test('negative or empty vault value never inverts trades',()=>{
  for(const pv of [-500,0,NaN,undefined]){
    const d=drift(pv,[{basket:A,weight:70},{basket:B,weight:30}],[50,50]);
    assert.ok(d.every(x=>x.action==='hold'&&x.deltaDollars===0),String(pv));
  }
});
test('guard passes tight gap, refuses wide gap',()=>{assert.equal(guard(1578.3,1579.11).ok,true);assert.equal(guard(69.267,110.5).ok,false);assert.ok(guard(69.267,110.5).gapPct>37)});
test('guard boundary: exactly 1% passes, just over refuses',()=>{
  assert.equal(guard(101,100).ok,true);assert.equal(guard(101.01,100).ok,false);
});
test('guard refuses with no, zero, negative or NaN prices',()=>{
  for(const [m,o] of [[null,100],[100,null],[0,100],[100,0],[-5,100],[100,-5],[NaN,100]])assert.equal(guard(m,o).ok,false,`${m}/${o}`);
});
test('money formats commas and negatives',()=>{
  assert.equal(money(100000),'$100,000.00');assert.equal(money(-5.5),'-$5.50');assert.equal(money(NaN),'$0.00');
});
