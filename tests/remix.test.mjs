import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';

test('replace shorter microphone, preserve offset and reject mixed sessions',t=>{
  const dir=mkdtempSync(join(tmpdir(),'meting-remix-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const id=randomUUID(), person=randomUUID();
  function tone(source,hz,duration,offset,session=id){
    const name=join(dir,'meeting-'+session+'_'+source+'_'+offset+'ms_abcdef.webm');
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency='+hz+':duration='+duration,'-c:a','libopus',name]);
    return name;
  }
  const short=tone('track-'+person,300,0.5,0);
  const backup=tone('backup-'+person,600,2,0);
  const next=tone('track-'+randomUUID(),900,1,1000);
  const foreign=tone('track-'+randomUUID(),400,1,0,randomUUID());
  const out=join(dir,'out.wav');
  const run=(...inputs)=>spawnSync(process.execPath,['scripts/remix.mjs',out,...inputs],{encoding:'utf8'});
  assert.notEqual(run(short,foreign).status,0);
  assert.notEqual(run(short,short).status,0);
  assert.notEqual(run(short.replace('.webm','_unsynced.webm')).status,0);
  const mixed=run(short,backup,next);
  assert.equal(mixed.status,0,mixed.stderr);
  const data=execFileSync('ffmpeg',['-v','error','-i',out,'-f','s16le','-']);
  assert(Math.abs(data.length/32000-2)<0.05);
  function level(hz,start){
    let x=0,y=0;
    for(let i=start;i<start+4000;i++){
      const angle=2*Math.PI*hz*i/16000;
      x+=data.readInt16LE(i*2)*Math.cos(angle);
      y+=data.readInt16LE(i*2)*Math.sin(angle);
    }
    return Math.hypot(x,y)/4000;
  }
  assert(level(600,1000)>300 && level(300,1000)<50);
  assert(level(900,1000)<50 && level(900,20000)>300);
  const before=readFileSync(out);
  assert.notEqual(run(short).status,0);
  assert.deepEqual(readFileSync(out),before);
});

test('only use the second source inside an aligned silent window',t=>{
  const dir=mkdtempSync(join(tmpdir(),'meting-repair-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const session=randomUUID(),person=randomUUID();
  const file=(kind,offset)=>join(dir,'meeting-'+session+'_'+kind+'-'+person+'_'+offset+'ms_abc123.webm');
  const primary=file('track',0),other=file('backup',500),out=join(dir,'fixed.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=300:duration=4',
    '-af',"volume=0:enable='between(t,1,3)'",'-c:a','libopus',primary]);
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=600:duration=3','-c:a','libopus',other]);
  const job=spawnSync(process.execPath,['scripts/remix.mjs',out,'--repair-silence',primary,other],{encoding:'utf8'});
  assert.equal(job.status,0,job.stderr);
  const bytes=execFileSync('ffmpeg',['-v','error','-i',out,'-f','s16le','-']);
  function level(hz,time){
    let x=0,y=0;
    for(let i=time*16000;i<time*16000+1600;i++){
      x+=bytes.readInt16LE(i*2)*Math.cos(2*Math.PI*i*hz/16000);
      y+=bytes.readInt16LE(i*2)*Math.sin(2*Math.PI*i*hz/16000);
    }
    return Math.hypot(x,y)/1600;
  }
  assert(level(600,2)>300,job.stdout);
  assert(level(300,0.75)>300 && level(600,0.75)<50);
  assert(level(300,3.25)>300 && level(600,3.25)<50);
});
