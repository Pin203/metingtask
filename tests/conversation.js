const {chromium}=require('playwright');
const {fork,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const assert=require('node:assert/strict');
const {schedule,frequency}=require('./conversation-model');
const seconds=Number(process.env.MEETING_SECONDS||60);
const size=Number(process.env.PEERS||10);
const count=Number(process.env.ROOMS||1);
const video=process.env.CAMERAS==='1';
const all=(items,fn)=>Promise.all(items.map(fn));

function fixture({voice,hz,turns}){
  const Native=window.RTCPeerConnection, pcs=[];
  window.RTCPeerConnection=class extends Native{
    constructor(...args){super(...args);pcs.push(this)}
  };
  window.stats=async()=>{
    const data={};
    for(const [i,pc] of pcs.entries()){
      if(pc.connectionState!=='connected')continue;
      for(const s of (await pc.getStats()).values()){
        const key=s.kind+i+'-'+s.ssrc;
        if(s.type==='outbound-rtp')data['out'+key]=s.bytesSent;
        if(s.type==='inbound-rtp')data['in'+key]=s.bytesReceived;
      }
    }
    return {data,clock:window.clock?.()};
  };
  const Recorder=window.MediaRecorder;
  window.MediaRecorder=class extends Recorder{
    start(...args){super.start(...args);window.started=Date.now()}
    stop(){window.stopped=Date.now();super.stop()}
  };
  const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=async options=>{
    const ctx=new AudioContext({latencyHint:'playback'});
    await ctx.resume();
    const output=ctx.createMediaStreamDestination();
    const raw=Uint8Array.from(atob(voice),c=>c.charCodeAt(0));
    const speech=new Int16Array(raw.buffer);
    window.playTurns=epoch=>{
      const delay=(epoch-Date.now())/1000;
      if(delay<0)throw Error('missed start');
      const origin=ctx.currentTime+delay;
      window.clock=()=>ctx.currentTime-origin;
      for(const turn of turns){
        const buffer=ctx.createBuffer(1,Math.round(turn.length*16000),16000);
        const samples=buffer.getChannelData(0);
        window.fillTurn(samples,speech,hz,turn.level);
        const source=ctx.createBufferSource();
        source.buffer=buffer;source.connect(output);source.start(origin+turn.start);
      }
    };
    if(options.video){
      const cam=await get({video:{width:160,height:120,frameRate:{max:5}}});
      output.stream.addTrack(cam.getVideoTracks()[0]);
    }
    return output.stream;
  };
}

async function run(){
  assert(/^ws:\/\/127\.0\.0\.1:\d+$/.test(process.env.LIVEKIT_URL));
  assert(Number.isInteger(count)&&count>=1&&count<=5);
  assert(Number.isInteger(seconds)&&seconds>=50&&seconds<=3600&&seconds%5===0);
  assert(Number.isInteger(size)&&size>=4&&size<=10);
  const turns=schedule(seconds,size);
  const voices=['slt','rms'].map(voice=>execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',
    'flite=text=Please check the report and send the final notes to our team today:voice='+voice,
    '-ar','16000','-f','s16le','pipe:1']).toString('base64'));
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{
    ...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:''}});
  const browsers=[], rooms=[];
  try{
    server.stderr.pipe(process.stderr);
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(20000)});
    const url='http://127.0.0.1:'+String(line).trim().split(' ').pop()+'/room';
    for(let r=0;r<count;r++){
      const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
        args:['--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--disable-renderer-backgrounding']});
      browsers.push(browser);rooms.push([]);
    }
    for(let i=0;i<size;i++){
      await all(rooms,async(pages,r)=>{
        const p=await browsers[r].newPage({permissions:['microphone','camera'],viewport:{width:390,height:600}});
        p.setDefaultTimeout(90000);
        await p.addInitScript({path:require.resolve('./conversation-model')});
        await p.addInitScript(fixture,{voice:voices[i%2],hz:frequency(r,i),turns:turns.filter(t=>t.peer===i)});
        await p.goto(i?pages[0].url():url);
        await p.fill('#name','R'+r+'-P'+i);
        await p.setChecked('#wantCam',video);
        await p.check('#wantMic');
        await p.click('#enter');
        await p.waitForSelector('#meeting');
        if(video)await p.check('#focusVideo');
        pages.push(p);
      });
      console.log('joined',(i+1)*count);
    }
    const hosts=rooms.map(room=>room[0]), pages=rooms.flat();
    assert.equal(new Set(hosts.map(p=>p.url())).size,count);
    await all(pages,async(p,i)=>{
      await p.waitForFunction(n=>document.querySelector('#size').textContent===n+'/50' &&
        [...document.querySelectorAll('#tiles video')].filter(v=>v.srcObject?.getAudioTracks()[0]?.readyState==='live').length===n,size);
      if(video)await p.evaluate(n=>{while(n-->0)document.querySelector('#next').click()},i%size%(size-1));
      // A concurrent roster update can redraw the checkbox before our acknowledgement.
      // Never retry a click blindly. Wait for the server-confirmed roster below.
      await p.click('#consent');
    });
    await all(pages,p=>p.waitForFunction(n=>document.querySelector('#consent').checked &&
      document.querySelector('#approval').textContent.startsWith(n+'/'+n+' đồng ý'),size,{polling:500}));
    await all(hosts,p=>p.click('#record'));
    await all(pages,p=>p.waitForSelector('#indicator:not(:empty)'));
    const sample=()=>all(pages,p=>p.evaluate(()=>window.stats()));
    const before=await sample();
    const epoch=Date.now()+3000*count;
    await all(pages,p=>p.evaluate(t=>window.playTurns(t),epoch));
    console.log('scheduled',turns.length,'turns per room',seconds,'seconds');
    await sleep(epoch-Date.now()+seconds*1000+500);
    // Give slow virtual audio devices time to finish. Never count this extra
    // time as a successful real-time run.
    const clocks=await all(pages,p=>p.evaluate(()=>window.clock()));
    const deadline=Date.now()+Math.min(60000,seconds*1000);
    let elapsed=Math.min(...clocks);
    while(elapsed<seconds && Date.now()<deadline){
      await sleep(Math.min(2000,Math.max(200,(seconds-elapsed)*1000)));
      elapsed=Math.min(...await all(pages,p=>p.evaluate(()=>window.clock())));
    }
    const after=await sample();
    // A withdrawal or disconnect can already have stopped the recording.
    // Never click Start again, and preserve diagnostics from the other rooms.
    const stops=await all(hosts,p=>p.evaluate(()=>{
      const button=document.querySelector('#record');
      if(!document.querySelector('#indicator').textContent || button.hidden || button.disabled)return false;
      button.click();
      return true;
    }));
    console.log('still recording at stop',stops);
    let failed=stops.some(stopped=>!stopped);
    for(const [r,p] of hosts.entries()){
      const link=p.locator('#downloads a').first();
      if(!await link.waitFor({timeout:15000}).then(()=>true,()=>false)){
        console.log('room',r,'no recording');
        failed=true;
        continue;
      }
      const result=await link.evaluate(async(link,{epoch,turns,room})=>{
        const data=await (await fetch(link.href)).arrayBuffer();
        const buffer=await new OfflineAudioContext(1,1,8000).decodeAudioData(data);
        return {duration:buffer.duration,wall:(window.stopped-window.started)/1000,
          missing:window.inspectTurns(buffer.getChannelData(0),8000,turns,room,(epoch-window.started)/1000).filter(t=>!t.ok)};
      },{epoch,turns,room:r});
      console.log('room',r,'duration',result.duration,'wall',result.wall,'missed',result.missing.length,result.missing.slice(0,4));
      if(!Number.isFinite(result.wall) || result.missing.length || result.duration<result.wall*.9)failed=true;
    }
    const totals={};
    console.log('final source seconds',Math.min(...after.map(s=>s.clock)));
    console.log('source seconds at deadline',Math.min(...clocks),Math.max(...clocks));
    if(clocks.some(t=>!Number.isFinite(t) || t<seconds*.98))failed=true;
    let audioBytes=0;
    for(const [i,{data:stats}] of after.entries()){
      for(const prefix of ['outaudio','inaudio',...(video?['outvideo','invideo']:[])]){
        const moving=Object.keys(stats).filter(k=>k.startsWith(prefix)&&stats[k]>(before[i].data[k]??0));
        if(prefix==='outaudio')for(const k of moving)audioBytes+=stats[k]-(before[i].data[k]??0);
        totals[prefix]=(totals[prefix]||0)+moving.length;
        if(moving.length!==(prefix==='inaudio'?size-1:1))failed=true;
      }
    }
    console.log('moving RTP streams',totals,'sent audio bytes',audioBytes);
    assert(!failed,'missing turns, short recordings or stalled streams');
  }finally{await all(browsers,b=>b.close());server.kill()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
