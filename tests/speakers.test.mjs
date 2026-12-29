import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {timeline} from '../scripts/speakers.mjs';

test('order speaker segments and refuse duplicate tracks',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mt-voices-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const session=randomUUID(), output=join(dir,'sample.txt');
  function audio(offset,duration){
    const file=join(dir,'meeting-'+session+'_track-'+randomUUID()+'_'+offset+'ms_012345.webm');
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration='+duration,'-c:a','libopus',file]);
    return file;
  }
  const a=audio(1500,61), b=audio(0,1);
  let index=0;
  t.mock.method(globalThis,'fetch',async(url,{body})=>{
    assert.equal(url,'http://127.0.0.1:8080/inference');
    assert.equal(body.get('response_format'),'verbose_json');
    return Response.json({segments:[{start:0.25,text:['A','B','C'][index++]}]});
  });
  await assert.rejects(timeline(output,[a,a]),/mỗi micro/);
  assert.equal(index,0);
  await timeline(output,[a,b]);
  const lines=readFileSync(output,'utf8').trim().split('\n');
  assert.deepEqual(lines.map(x=>x.slice(-1)),['C','A','B']);
  assert(lines[2].startsWith('[61.750s]'));
});
