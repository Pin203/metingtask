function verify(wav,transcriptText){
  const v=new DataView(wav([-2,-0.5,0,0.5,2]));
  if(v.byteLength!==54 || v.getUint32(0)!==0x52494646 || v.getUint32(24,true)!==16000 ||
     v.getUint32(40,true)!==10 || v.getInt16(44,true)!==-32768 || v.getInt16(52,true)!==32767)
    throw Error('PCM format');
  if(transcriptText({text:'  Lan sẽ\n giao cho Minh. '})!=='Lan sẽ giao cho Minh.')throw Error('text');
  for(const value of [null,{}, {text:' '},{text:2}]){
    let rejected=false;
    try{transcriptText(value)}catch{rejected=true}
    if(!rejected)throw Error('invalid response');
  }
}
const {wav,transcriptText}=require('../frontend/voice');
require('node:test')('PCM and transcript validation',()=>verify(wav,transcriptText));

require('node:test')('warn about cumulative clock delay even above 90% duration',()=>{
  const lag=require('../frontend/recording-clock');
  const assert=require('node:assert/strict');
  assert.equal(lag(4,1),0);
  assert.equal(lag(6,5),1);
  assert.equal(lag(120,119.5),0);
  assert.equal(lag(1000,998),2);
  assert.equal(lag(3600,3556),44);
  assert.equal(lag(10,10.01),0);
});
