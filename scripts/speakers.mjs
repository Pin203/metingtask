import {writeFile,stat} from 'node:fs/promises';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {trackInfo} from './track.mjs';
import {streamSpeech} from './transcribe.mjs';

export async function timeline(output,files){
  if(extname(output)!=='.txt'||!files.length||files.length>50)throw Error('Cần tệp .txt và 1–50 micro.');
  const tracks=files.map(trackInfo);
  const seen=new Set();
  for(const [i,track] of tracks.entries()){
    if(track.session!==tracks[0].session)throw Error('Khác phiên ghi.');
    if(seen.has(track.person))throw Error('Chỉ chọn một bản cho mỗi micro.');
    seen.add(track.person);
    if(!(await stat(files[i])).isFile())throw Error('Cần tệp âm thanh.');
  }
  const lines=[];
  for(const [i,file] of files.entries()){
    const {person,offset}=tracks[i];
    await streamSpeech(file,true,(segments,minute)=>{
      for(const segment of segments){
        lines.push({person,ms:offset+60000*minute+segment.ms,text:segment.text});
      }
    });
  }
  if(!lines.length)throw Error('Chưa nhận diện được lời thoại.');
  lines.sort((a,b)=>a.ms-b.ms);
  const text=lines.map(({person,ms,text})=>'['+(ms/1000).toFixed(3)+'s] Micro '+person+' · '+text).join('\n');
  await writeFile(output,text+'\n',{flag:'wx',mode:0o600});
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [consent,output,...files]=process.argv.slice(2);
  if(consent!=='--local-whisper')throw Error('Dùng node scripts/speakers.mjs --local-whisper loi.txt <các tệp micro>');
  await timeline(output,files);
}
