import {resolve,extname,dirname,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {statSync,mkdtempSync,linkSync,rmSync} from 'node:fs';

import {trackInfo} from './track.mjs';
const repair=process.argv[3]==='--repair-silence';
const files=process.argv.slice(repair?4:3);
const output=process.argv[2];
if(!files.length || files.length>100 || extname(output)!=='.wav')
  throw Error('Dùng node scripts/remix.mjs ketqua.wav <các tệp micro riêng cùng phiên>');
let session;
const speakers=new Map();
for(const file of files){
  const {session:id,source,person,offset,extension}=trackInfo(file);
  if(!statSync(file).isFile())throw Error('Cần tệp âm thanh.');
  if(session && session!==id)throw Error('Không ghép hai phiên khác nhau.');
  session=id;
  const pair=speakers.get(person) || {};
  if(pair[source])throw Error('Trùng nguồn của một người. Chọn một tệp cho mỗi nguồn.');
  const input=['-protocol_whitelist','file','-f',({webm:'matroska',ogg:'ogg',m4a:'mov'})[extension],'-i',resolve(file)];
  // MediaRecorder may omit WebM duration. Count decoded mono samples instead.
  const result=spawnSync('ffmpeg',['-nostdin','-v','error','-xerror',...input,'-map','0:a:0','-ac','1','-ar','8000','-af','asetpts=N/SR/TB','-f','null','-progress','pipe:1','-'],{encoding:'utf8'});
  if(result.error)throw result.error;
  const micros=Number([...result.stdout.matchAll(/^out_time_us=(\d+)/gm)].at(-1)?.[1]);
  if(result.status!==0 || !micros)throw Error('Không giải mã được tệp. Kiểm tra từng micro trước khi ghép.');
  pair[source]={input,offset:Number(offset),seconds:micros/1000000,source};
  speakers.set(person,pair);
}
function silentWindows(primary,other){
  const probe=spawnSync('ffmpeg',['-nostdin','-v','info',...primary.input,'-map','0:a:0',
    '-af','aresample=16000,asetpts=N/SR/TB,silencedetect=noise=-60dB:d=1','-f','null','-'],
    {encoding:'utf8',maxBuffer:8*1024*1024});
  if(probe.status!==0)throw Error('Không kiểm tra được khoảng lặng.');
  const windows=[];
  let start;
  for(const line of probe.stderr.split(/\r?\n/)){
    const hit=line.match(/^\[silencedetect [^\]]+\] silence_(start|end): ([0-9.]+)/);
    if(!hit)continue;
    const time=Number(hit[2])+primary.offset/1000;
    if(hit[1]==='start'){start=time;continue}
    if(start===undefined)continue;
    // Leave a margin for clock jitter and filter frames at both edges.
    const left=Math.max(start+0.1,other.offset/1000);
    const right=Math.min(time-0.1,other.offset/1000+other.seconds);
    if(right>left)windows.push('between(t,'+left.toFixed(3)+','+right.toFixed(3)+')');
    start=undefined;
  }
  if(windows.length>300)throw Error('Quá nhiều khoảng lặng. Kiểm tra tệp riêng.');
  return windows;
}

const inputs=[],filters=[],labels=[];
let inputCount=0;
function align(track){
  inputs.push(...track.input);
  return '['+(inputCount++)+':a:0]aresample=16000,aformat=channel_layouts=mono,asetpts=N/SR/TB,adelay='+track.offset+':all=1';
}
for(const {track,backup} of speakers.values()){
  const best=(!track || backup?.seconds>track.seconds)?backup:track;
  const other=best===track?backup:track;
  const windows=repair && other?silentWindows(best,other):[];
  const i=labels.length;
  console.log('Micro',i+1,best.source,best.seconds.toFixed(2),'giây',best.offset,'ms, vùng đối chiếu',windows.length);
  const label='[a'+i+']';
  if(windows.length){
    filters.push(align(best)+'[main'+i+']');
    filters.push(align(other)+",asetnsamples=n=160:p=0,volume=0:enable='not("+windows.join('+')+")'[fill"+i+']');
    filters.push('[main'+i+'][fill'+i+']amix=inputs=2:duration=first:normalize=0'+label);
  }else filters.push(align(best)+label);
  labels.push(label);
}
const i=labels.length;
filters.push(labels.join('')+'amix=inputs='+i+':duration=longest:normalize=1[out]');
// Publish only a finished file and never replace an existing recording.
const dir=mkdtempSync(join(dirname(resolve(output)),'.remix-'));
const temp=join(dir,'mix.wav');
try{
  const mix=spawnSync('ffmpeg',['-v','error','-nostdin','-n',...inputs,
    '-filter_complex',filters.join(';'),'-map','[out]','-c:a','pcm_s16le',temp],{stdio:'inherit'});
  if(mix.error)throw mix.error;
  if(mix.status!==0)throw Error('Không xuất được tệp.');
  linkSync(temp,resolve(output));
}finally{
  rmSync(dir,{recursive:true,force:true});
}
