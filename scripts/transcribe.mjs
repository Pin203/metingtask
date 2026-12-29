import {spawn} from 'node:child_process';
import {open} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import voice from '../frontend/voice.js';

const rate=16000;
const blockBytes=rate*2*60;
async function speech(data,verbose){
  const header=voice.wav([]), view=new DataView(header);
  view.setUint32(4,36+data.length,true);
  view.setUint32(40,data.length,true);
  const body=new FormData();
  body.append('file',new Blob([header,data],{type:'audio/wav'}),'segment.wav');
  body.append('language','vi');
  body.append('response_format',verbose?'verbose_json':'json');
  const res=await fetch('http://127.0.0.1:8080/inference',{
    method:'POST',body,redirect:'error',credentials:'omit',signal:AbortSignal.timeout(180000)
  });
  if(!res.ok)throw Error('Whisper không phản hồi đúng.');
  const result=await res.json();
  if(verbose){
    if(!Array.isArray(result?.segments))throw Error('Whisper cần hỗ trợ verbose_json với mốc từng câu.');
    return result.segments.map(({start,text})=>{
      if(!Number.isFinite(start)||start<0||start>=data.length/(rate*2))throw Error('Mốc lời thoại ngoài đoạn ghi.');
      return {ms:Math.round(start*1000),text:voice.transcriptText({text})};
    });
  }
  if(typeof result?.text!=='string')throw Error('Thiếu lời thoại.');
  return result.text.trim()?voice.transcriptText(result):'[Không có lời thoại được nhận diện]';
}

export async function transcribeFile(input,output){
  if(extname(output)!=='.txt')throw Error('Cần đường dẫn .txt mới.');
  const file=await open(output,'wx',0o600);
  try{
    return await streamSpeech(input,false,(text,index)=>file.writeFile('['+index*60+'s] '+text+'\n'));
  }finally{await file.close()}
}

export async function streamSpeech(input,verbose,consume){
  const format=new Map([['.wav','wav'],['.webm','matroska'],['.ogg','ogg'],['.m4a','mov']]).get(extname(input));
  if(!format)throw Error('Định dạng âm thanh chưa hỗ trợ.');
  let count=0;
  async function write(data){
    await consume(await speech(data,verbose),count);
    count++;
  }
  const child=spawn('ffmpeg',['-nostdin','-v','error','-xerror','-protocol_whitelist','file',
    '-f',format,'-i',resolve(input),'-map','0:a:0','-ac','1','-ar',String(rate),'-f','s16le','pipe:1'],
    {stdio:['ignore','pipe','ignore']});
  const done=new Promise(resolve=>{
    child.once('error',()=>resolve(false));
    child.once('close',code=>resolve(code===0));
  });
  try{
    const block=Buffer.alloc(blockBytes);
    let used=0;
    for await(const chunk of child.stdout){
      let pos=0;
      while(pos<chunk.length){
        const n=chunk.copy(block,used,pos);
        used+=n;
        pos+=n;
        if(used===blockBytes){await write(block);used=0}
      }
    }
    if(!await done)throw Error('Không giải mã được âm thanh. Kiểm tra FFmpeg.');
    if(used)await write(block.subarray(0,used));
    if(!count)throw Error('Bản ghi trống.');
    return count;
  }finally{
    child.kill();
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,output,consent]=process.argv.slice(2);
  if(consent!=='--local-whisper')throw Error('Dùng node scripts/transcribe.mjs tep.wav loi.txt --local-whisper để gửi từng phút đến Whisper trên máy này.');
  try{console.log('Số đoạn đã xử lý',await transcribeFile(input,output))}
  catch(e){console.error('Phiên âm chưa hoàn tất. Giữ lại các đoạn đã ghi thành công.',e.message);process.exitCode=1}
}
