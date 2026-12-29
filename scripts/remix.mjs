import {basename,resolve,extname,dirname,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {statSync,mkdtempSync,linkSync,rmSync} from 'node:fs';

const uid='[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const pattern=new RegExp('^meeting-('+uid+')_(track|backup)-('+uid+')_([0-9]{1,8})ms_[a-f0-9]{6}[.](webm|ogg|m4a)$');
const files=process.argv.slice(3);
const output=process.argv[2];
if(!files.length || files.length>100 || extname(output)!=='.wav')
  throw Error('Dùng node scripts/remix.mjs ketqua.wav <các tệp micro riêng cùng phiên>');
let session;
const speakers=new Map();
for(const file of files){
  const match=pattern.exec(basename(file));
  if(!match || !statSync(file).isFile())throw Error('Cần tệp micro đã đồng bộ, giữ nguyên tên tải xuống.');
  const [,id,source,person,offset,extension]=match;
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
const inputs=[],filters=[];
let i=0;
for(const {track,backup} of speakers.values()){
  const best=(!track || backup?.seconds>track.seconds)?backup:track;
  console.log('Micro',i+1,best.source,best.seconds.toFixed(2),'giây',best.offset,'ms');
  inputs.push(...best.input);
  filters.push('['+i+':a:0]aresample=16000,aformat=channel_layouts=mono,adelay='+best.offset+':all=1[a'+i+']');
  i++;
}
const labels=filters.map((_,index)=>'[a'+index+']').join('');
filters.push(labels+'amix=inputs='+i+':duration=longest:normalize=1[out]');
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
