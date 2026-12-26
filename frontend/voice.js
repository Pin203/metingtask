'use strict';
// PCM16 mono for whisper.cpp's /inference endpoint.
function wav(samples){
  const bytes=new ArrayBuffer(44+2*samples.length);
  const view=new DataView(bytes);
  const put=(i,s)=>[...s].forEach((c,j)=>view.setUint8(i+j,c.charCodeAt(0)));
  const u16=(i,v)=>view.setUint16(i,v,true);
  const u32=(i,v)=>view.setUint32(i,v,true);
  put(0,'RIFF');u32(4,bytes.byteLength-8);put(8,'WAVEfmt ');
  u32(16,16);u16(20,1);u16(22,1);u32(24,16000);
  u32(28,32000);u16(32,2);u16(34,16);put(36,'data');u32(40,bytes.byteLength-44);
  samples.forEach((v,i)=>{
    const x=Math.max(-1,Math.min(1,v));
    view.setInt16(44+i*2,Math.round(x*(x<0?32768:32767)),true);
  });
  return bytes;
}
function transcriptText(data){
  if(typeof data?.text!=='string'||!data.text.trim())throw Error('Không có lời nói.');
  return data.text.trim().replace(/\s+/g,' ');
}
async function transcribe(blob,people=[]){
  const decoder=new OfflineAudioContext(1,1,16000);
  const decoded=await decoder.decodeAudioData(await blob.arrayBuffer());
  const context=new OfflineAudioContext(1,decoded.length,16000);
  const source=context.createBufferSource();
  source.buffer=decoded;
  source.connect(context.destination);
  source.start();
  const mono=await context.startRendering();
  const form=new FormData();
  form.append('file',new Blob([wav(mono.getChannelData(0))],{type:'audio/wav'}),'voice.wav');
  form.append('language','vi');
  const roster=people.map(n=>n.replace(/[\r\n]/g,' ').trim()).filter(Boolean).join(', ').slice(0,300);
  if(roster)form.append('prompt','Cuộc họp có các thành viên '+roster+'.');
  form.append('response_format','json');
  const response=await fetch('http://127.0.0.1:8080/inference',{
    method:'POST',body:form,credentials:'omit',redirect:'error',
    referrerPolicy:'no-referrer',signal:AbortSignal.timeout(180000)
  });
  if(!response.ok)throw Error('Whisper unavailable');
  return transcriptText(await response.json());
}
if(typeof module!=='undefined')module.exports={wav,transcriptText,transcribe};
