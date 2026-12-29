import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {transcribeFile} from '../scripts/transcribe.mjs';

test('stream an hour plus a tail to a mocked loopback service and keep partial text',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'meting-audio-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const wav=join(dir,'tone.wav'), out=join(dir,'out.txt');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=400:sample_rate=16000:duration=3601',wav]);
  let counter=0;
  const mock=t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(url,'http://127.0.0.1:8080/inference');
    assert.equal(opts.redirect,'error');
    const f=opts.body.get('file');
    const bytes=(++counter===61?1:60)*32000;
    assert.equal(f.size,bytes+44);
    assert.equal(new DataView(await f.slice(0,44).arrayBuffer()).getUint32(40,true),bytes);
    return Response.json({text:'Lan gửi báo cáo'});
  });
  assert.equal(await transcribeFile(wav,out),61);
  assert.match(readFileSync(out,'utf8'),/\[3600s\] Lan gửi báo cáo/);
  await assert.rejects(transcribeFile(wav,out),{code:'EEXIST'});
  let calls=0;
  mock.mock.mockImplementation(async()=>++calls===1?Response.json({text:'Đầu'}):new Response(null,{status:503}));
  const partial=join(dir,'partial.txt');
  await assert.rejects(transcribeFile(wav,partial),/Whisper/);
  assert.equal(readFileSync(partial,'utf8'),'[0s] Đầu\n');
});
