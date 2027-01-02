const test=require('node:test');
const assert=require('node:assert/strict');
const {schedule,inspect,frequency}=require('./conversation-model');

test('ten open microphones, mostly one speaker, with pauses and interruptions',()=>{
  const turns=schedule(60);
  const counts=[0,0,0,0,0];
  for(let i=0;i<600;i++){
    const active=turns.filter(t=>t.start<=i/10 && t.start+t.length>i/10);
    assert.equal(new Set(active.map(t=>t.peer)).size,active.length);
    counts[active.length]++;
  }
  assert.deepEqual(new Set(turns.map(t=>t.peer)).size,10);
  assert(counts.every(n=>n>0));
  assert(counts[1]>300);
  assert.equal(new Set(Array.from({length:50},(_,i)=>frequency(Math.floor(i/10),i%10))).size,50);
});

test('detect missing quiet interruption even if the recording length is unchanged',()=>{
  const turns=schedule(30);
  const rate=8000;
  const signal=new Float32Array(30*rate);
  const missing=turns.find(t=>t.level<1);
  const add=t=>{
    for(let i=0;i<t.length*rate;i++){
      signal[t.start*rate+i]+=.06*t.level*Math.sin(2*Math.PI*frequency(0,t.peer)*i/rate);
    }
  };
  turns.filter(t=>t!==missing).forEach(add);
  const failed=()=>inspect(signal,rate,turns,0,0).filter(t=>!t.ok);
  assert.deepEqual(failed().map(t=>t.start),[missing.start]);
  add(missing);
  assert.deepEqual(failed(),[]);
  assert(inspect(signal,rate,turns,1,0).every(t=>!t.ok));
});
