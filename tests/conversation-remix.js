// Offline control for the live conversation test. No browser or network.
const {randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {schedule,frequency,inspect,fillTurn}=require('./conversation-model');
const dir=mkdtempSync(join(tmpdir(),'conversation-'));
const turns=schedule(60);
function ffmpeg(args,input){
  return execFileSync('ffmpeg',['-v','error',...args],{input,maxBuffer:5000000});
}
try{
  const voices=['slt','rms'].map(voice=>{
    const data=ffmpeg(['-f','lavfi','-i','flite=text=Please check the report and send the final notes to our team today:voice='+voice,
      '-ar','16000','-f','s16le','pipe:1']);
    return new Int16Array(data.buffer,data.byteOffset,data.byteLength/2);
  });
  for(let room=0;room<5;room++){
    const id=randomUUID(),files=[];
    for(let peer=0;peer<10;peer++){
      const audio=new Float32Array(60*16000);
      for(const t of turns.filter(t=>t.peer===peer)){
        fillTurn(audio.subarray(t.start*16000,(t.start+t.length)*16000),voices[peer%2],frequency(room,peer),t.level);
      }
      const file=join(dir,'meeting-'+id+'_backup-'+randomUUID()+'_0ms_abcdef.webm');
      ffmpeg(['-f','f32le','-ar','16000','-ac','1','-i','pipe:0','-c:a','libopus','-b:a','24k',file],Buffer.from(audio.buffer));
      files.push(file);
    }
    const output=join(dir,id+'.wav');
    execFileSync(process.execPath,['scripts/remix.mjs',output,...files]);
    const raw=ffmpeg(['-i',output,'-ar','8000','-f','f32le','pipe:1']);
    const audio=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4);
    assert(Math.abs(audio.length/8000-60)<.1);
    // The mixer averages ten microphone tracks. Restore that gain for analysis.
    for(let i=0;i<audio.length;i++)audio[i]*=files.length;
    const missed=inspect(audio,8000,turns,room,0).filter(t=>!t.ok);
    assert.deepEqual(missed,[]);
    console.log('room',room,turns.length,'turns verified');
  }
}finally{rmSync(dir,{recursive:true,force:true})}
