const {chromium}=require('playwright');
const {fork}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const {readFileSync,mkdtempSync,writeFileSync,rmSync}=require('node:fs');
const {wav}=require('../frontend/voice');
const {setTimeout:sleep}=require('node:timers/promises');

const count=Number(process.env.ROOMS||5), size=Number(process.env.PEERS||10);
const isolate=process.env.ISOLATE_RECORDERS==='1';
const audioOnly=process.env.AUDIO_ONLY==='1';
const skipCameras=process.env.SKIP_CAMERAS==='1';
const lite=process.env.CAMERA_LITE==='1';
const cameras=lite?size:Number(process.env.PUBLISHERS||size);
const publishers=Number(process.env.PUBLISHERS||size);
const seconds=Number(process.env.MEETING_SECONDS||60);
const colors=['#ee2222','#22ee22','#2222ee','#eeee22','#22eeee'];
const tones=[400,550,700,850,1000];
const all=(items,fn)=>Promise.all(items.map(fn));

// Feed distinct markers through the application's normal publication path.
function devices(color){
  const Recorder=window.MediaRecorder;
  window.MediaRecorder=class extends Recorder{
    start(...args){window.recordStart=performance.now();super.start(...args)}
    stop(){window.wallSeconds=(performance.now()-window.recordStart)/1000;super.stop()}
  };
  const Native=window.RTCPeerConnection;
  const connections=new Set();
  window.RTCPeerConnection=class extends Native{
    constructor(...args){super(...args);connections.add(this)}
  };
  window.counters=async()=>{
    const bytes={};
    for(const pc of connections){
      if(pc.connectionState!=='connected')continue;
      for(const s of (await pc.getStats()).values()){
        if(s.type==='outbound-rtp' && s.kind==='video')bytes['sent'+s.ssrc]=s.framesEncoded;
        if(s.type==='inbound-rtp' && s.kind==='video')bytes['decoded'+s.ssrc]=s.framesDecoded;
        if(s.type==='inbound-rtp')bytes[s.kind+s.ssrc]=s.bytesReceived;
      }
    }
    return bytes;
  };
  const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=async constraints=>{
    const mic=constraints.audio?await get({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}):new MediaStream();
    if(!constraints.video)return mic;
    const canvas=document.createElement('canvas');
    canvas.width=160;canvas.height=120;
    const ctx=canvas.getContext('2d');
    let x=0;
    function frame(){
      ctx.fillStyle=color;
      ctx.fillRect(0,0,160,120);
      ctx.fillStyle='white';
      ctx.fillRect(x++%150,0,10,12);
    }
    frame();
    const interval=setInterval(frame,200);
    window.fixture={canvas,interval};
    return new MediaStream([...mic.getTracks(),...canvas.captureStream(5).getTracks()]);
  };
}
async function snapshot(p,r,member){
  await p.waitForFunction(({n,color,room,audio,noVideo})=>{
    const tiles=[...document.querySelectorAll('#tiles figure')];
    if(tiles.length!==n || tiles.some(t=>!t.textContent.startsWith('R'+room+'-')))return false;
    const streams=tiles.slice(1).map(t=>t.querySelector('video'));
    if(streams.filter(v=>v.srcObject?.getAudioTracks()[0]?.readyState==='live').length!==audio)return false;
    if(noVideo)return streams.every(v=>v.srcObject?.getVideoTracks().length===0);
    const visible=streams.filter(v=>v.offsetWidth && v.videoWidth);
    if(visible.length!==1)return false;
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(visible[0],0,0,1,1);
    const rgb=ctx.getImageData(0,0,1,1).data;
    return [0,1,2].every(i=>Math.abs(rgb[i]-parseInt(color.slice(1+i*2,3+i*2),16))<65);
  },{noVideo:audioOnly||skipCameras,n:size,color:colors[r],room:r,audio:publishers-Number(member<publishers)},{timeout:90000,polling:500});
  return p.evaluate(()=>window.counters());
}
function resources(){
  const cpu=readFileSync('/sys/fs/cgroup/cpu.stat','utf8').match(/usage_usec (\d+)/);
  const mem=readFileSync('/sys/fs/cgroup/memory.stat','utf8').match(/^anon (\d+)/m);
  return {time:performance.now(),cpu:Number(cpu[1]),ram:Number(mem[1])};
}
async function run(){
  assert(!lite || (!audioOnly && !skipCameras));
  assert(Number.isInteger(count)&&count>=2&&count<=5);
  assert(Number.isInteger(size)&&size>=2&&size<=10);
  assert(Number.isInteger(publishers)&&publishers>=2&&publishers<=size);
  assert(Number.isInteger(seconds)&&seconds>=10);
  assert(/^ws:\/\/127\.0\.0\.1:\d+$/.test(process.env.LIVEKIT_URL));
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{
    ...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:''}});
  const rooms=Array.from({length:count},()=>[]);
  const browsers=[];
  const dir=mkdtempSync('/tmp/mt-tones-');
  try{
    server.stderr.pipe(process.stderr);
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)});
    const url='http://127.0.0.1:'+String(line).trim().split(' ').pop()+'/room';
    // Linux only. Reserve the first available logical CPU for the five recording browsers.
    let cores;
    if(isolate){
      const list=readFileSync('/proc/self/status','utf8').match(/^Cpus_allowed_list:\s*(.+)$/m)[1];
      cores=list.split(',').flatMap(range=>{
        const [a,b=a]=range.split('-').map(Number);
        return Array.from({length:b-a+1},(_,i)=>a+i);
      });
      assert(cores.length>=4,'need at least four CPUs');
      console.log('recorder CPU',cores.slice(0,1),'guest CPUs',cores.slice(1,4));
    }
    for(let i=0;i<count*(isolate?2:1);i++){
      const r=i%count;
      const file=dir+'/'+r+'.wav';
      const samples=Float32Array.from({length:32000},(_,i)=>0.1*Math.sin(2*Math.PI*tones[r]*i/16000));
      writeFileSync(file,Buffer.from(wav(samples)));
      let executablePath=process.env.CHROMIUM_PATH||undefined;
      if(isolate){
        const cpus=(i<count?cores.slice(0,1):cores.slice(1,4)).join(',');
        executablePath=dir+'/browser-'+i;
        writeFileSync(executablePath,'#!/bin/sh\nexec taskset -c '+cpus+' "$TEST_CHROMIUM" "$@"\n',{mode:0o700});
      }
      browsers.push(await chromium.launch({executablePath,
      env:{...process.env,TEST_CHROMIUM:process.env.CHROMIUM_PATH||chromium.executablePath()},
      args:['--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
        '--disable-renderer-backgrounding','--use-fake-device-for-media-stream',
        '--use-file-for-fake-audio-capture='+file]}));
    }
    for(let i=0;i<size;i++){
      await all(rooms,async(pages,r)=>{
        const p=await browsers[r+(isolate && i?count:0)].newPage({permissions:['microphone','camera']});
        p.setDefaultTimeout(90000);
        await p.addInitScript(devices,colors[r]);
        await p.goto(i?pages[0].url():url);
        await p.fill('#name','R'+r+'-P'+i);
        await p.setChecked('#wantMic',i<publishers);
        await p.setChecked('#wantCam',!audioOnly && i<cameras);
        if(lite)await p.check('#cameraLite');
        await p.click('#enter');
        await p.waitForSelector('#meeting');
        if(lite)assert(await p.isChecked('#focusVideo'));
        else await p.check('#focusVideo');
        if(skipCameras)await p.check('#skipCameras');
        pages.push(p);
      });
      console.log('joined',count*(i+1));
    }
    const hosts=rooms.map(pages=>pages[0]);
    assert.equal(new Set(hosts.map(p=>p.url())).size,count);
    await all(hosts,async(p,r)=>{
      await p.fill('#text','marker-'+r);
      await p.click('#send button');
    });
    const pages=rooms.flat();
    await all(pages,async(p,i)=>{
      await p.waitForFunction(n=>document.querySelector('#size').textContent===n+'/50',size);
      await p.evaluate(n=>{while(n-->0)document.querySelector('#next').click()},(i%size)<cameras?(i%size)%(cameras-1):i%cameras);
      await p.waitForSelector('#messages p');
      await p.click('#consent');
    });
    await all(pages,p=>p.waitForFunction(n=>document.querySelector('#approval').textContent===n+'/'+n+' đồng ý' && document.querySelector('#consent').checked,size));
    const sample=()=>all(pages,(p,i)=>snapshot(p,Math.floor(i/size),i%size));
    await sample();
    await all(hosts,p=>p.click('#record'));
    await all(pages,p=>p.waitForSelector('#indicator:not(:empty)'));
    console.log('recording',{count,size,publishers,seconds});
    const start=resources(), before=await sample();
    await sleep(seconds*1000);
    const after=await sample(),end=resources();
    const elapsed=(end.time-start.time)/1000;
    if(lite){
      const frames=after.map((stats,i)=>['sent','decoded'].map(kind=>
        Object.keys(stats).filter(k=>k.startsWith(kind)).reduce((sum,k)=>sum+Math.max(0,stats[k]- (before[i][k]??stats[k])),0)));
      console.log('minimum frames sent and decoded',...[0,1].map(j=>Math.min(...frames.map(pair=>pair[j]))));
      assert(frames.every(pair=>pair.every(n=>n>0)),'camera stalled');
    }
    const streams={audio:0,video:0};
    let bytes=0;
    for(const [i,stats] of after.entries()){
      for(const kind of ['audio','video']){
        const moving=Object.keys(stats).filter(k=>k.startsWith(kind)&&stats[k]>before[i][k]);
        streams[kind]+=moving.length;
        for(const k of moving)bytes+=stats[k]-before[i][k];
      }
    }
    console.log({elapsed,streams,cores:(end.cpu-start.cpu)/1e6/elapsed,
      anonGiB:end.ram/2**30,mediaMbps:bytes*8/elapsed/1e6});
    await all(pages,async(p,i)=>{
      const r=Math.floor(i/size);
      assert.deepEqual(await p.locator('#messages p').allTextContents(),['R'+r+'-P0: marker-'+r]);
    });
    // Abruptly remove one guest. Only their own room must stop recording.
    await rooms[0].at(-1).close();
    console.log('participant disconnected');
    await hosts[0].waitForSelector('#downloads a');
    await all(hosts.slice(1),async p=>{
      assert(await p.isVisible('#indicator:not(:empty)'));
      await p.click('#record');
    });
    console.log('recorders stopped');
    let short=0;
    for(const [r,p] of hosts.entries()){
      const result=await p.locator('#downloads a').first().evaluate(async(link,tones)=>{
        const ctx=new OfflineAudioContext(1,1,16000);
        const audio=await ctx.decodeAudioData(await (await fetch(link.href)).arrayBuffer());
        const data=audio.getChannelData(0);
        const levels=tones.map(f=>{
          const coef=2*Math.cos(2*Math.PI*f/16000);
          let power=0;
          for(let j=0;j+1600<=data.length;j+=1600){
            let a=0,b=0;
            for(let k=j;k<j+1600;k++){const v=data[k]+coef*a-b;b=a;a=v}
            power+=a*a+b*b-coef*a*b;
          }
          return Math.round(Math.sqrt(power));
        });
        return {duration:audio.duration,wall:window.wallSeconds,levels};
      },tones);
      console.log('room',r,result);
      assert(result.levels[r]>10*Math.max(1,...result.levels.filter((_,i)=>i!==r)),'unexpected audio marker');
      if(!(result.duration>=result.wall*0.9))short++;
    }
    assert.equal(short,0,'short group recordings');
    assert.equal(streams.audio,count*publishers*(size-1));
    assert.equal(streams.video,audioOnly||skipCameras?0:count*size);
    console.log('PASS');
  }finally{
    server.kill();
    await all(browsers,b=>b.close());
    rmSync(dir,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
