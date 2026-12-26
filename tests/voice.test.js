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
