// Diagnostic only. Five real host UIs and nine synthetic SDK guests per host.
const {chromium}=require('playwright');
const {fork}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const {setTimeout:sleep}=require('node:timers/promises');
const all=(a,f)=>Promise.all(a.map(f));

function monitor(){
  const Native=window.RTCPeerConnection;
  const connections=[];
  window.RTCPeerConnection=class extends Native{
    constructor(...args){super(...args);connections.push(this)}
  };
  window.sample=async()=>{
    const result={};
    for(const [i,pc] of connections.entries()){
      if(pc.connectionState!=='connected')continue;
      for(const s of (await pc.getStats()).values()){
        const key=i+'-'+s.ssrc;
        if(s.type==='outbound-rtp')result['out-'+s.kind+key]=s.kind==='audio'?s.bytesSent:s.framesEncoded;
        if(s.type==='inbound-rtp')result['in-'+s.kind+key]=s.kind==='audio'?s.bytesReceived:s.framesDecoded;
      }
    }
    return result;
  };
  const R=window.MediaRecorder;
  window.MediaRecorder=class extends R{
    start(...args){window.begin=performance.now();super.start(...args)}
    stop(){window.elapsed=(performance.now()-window.begin)/1000;super.stop()}
  };
}

async function joinGuest({key,index}){
  const {Room,RoomEvent,Track,AudioPresets}=window.LivekitClient;
  const ws=new WebSocket('ws://'+location.host+'/signal');
  const call=new Room({publishDefaults:{audioPreset:AudioPresets.speech}});
  const send=data=>ws.send(JSON.stringify(data));
  window.guests??=[];
  const guest={call,send};window.guests.push(guest);
  const info=await new Promise((resolve,reject)=>{
    ws.onopen=()=>send({type:'join',name:'Guest '+index,key,mic:false,cam:false});
    ws.onclose=()=>reject(Error('guest disconnected'));
    ws.onmessage=e=>{
      const m=JSON.parse(e.data);
      if(m.type==='welcome')resolve(m);
    };
    setTimeout(()=>reject(Error('admission timeout')),30000);
  });
  if(!window.source){
    const audio=await navigator.mediaDevices.getUserMedia({audio:true});
    window.source=[audio.getAudioTracks()[0]];
  }
  const subscribe=(pub,peer)=>{
    if(peer.identity===window.hostID)pub.setSubscribed(true);
  };
  call.on(RoomEvent.TrackPublished,subscribe);
  call.on(RoomEvent.TrackSubscribed,t=>document.body.appendChild(t.attach()));
  await call.connect(info.url,info.jwt,{autoSubscribe:false,websocketTimeout:15000,peerConnectionTimeout:30000});
  if(!window.hostID)window.hostID=call.remoteParticipants.keys().next().value;
  for(const p of call.remoteParticipants.values())for(const pub of p.trackPublications.values())subscribe(pub,p);
  const [mic]=window.source.map(t=>t.clone());
  guest.start=async()=>{
    await call.localParticipant.publishTrack(mic,{source:Track.Source.Microphone});
    send({type:'media',mic:true,cam:false});
  };
}

async function run(){
  assert(/^ws:\/\/127\.0\.0\.1:\d+$/.test(process.env.LIVEKIT_URL));
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:''}});
  const browsers=[];
  try{
    server.stderr.pipe(process.stderr);
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(20000)});
    const origin='http://127.0.0.1:'+String(line).trim().split(' ').pop();
    for(let i=0;i<2;i++)browsers.push(await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
      args:['--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--use-fake-device-for-media-stream']}));
    const rooms=await all([0,1,2,3,4],async r=>{
      const [host,guest]=await all(browsers,b=>b.newPage({permissions:['microphone','camera'],viewport:{width:390,height:500}}));
      await host.addInitScript(monitor);
      await host.goto(origin+'/room');
      await host.fill('#name','Host '+r);
      await host.uncheck('#wantCam');
      await host.click('#enter');
      await host.waitForSelector('#meeting');
      await guest.goto(origin+'/health');
      await guest.evaluate(monitor);
      await guest.addScriptTag({path:'node_modules/livekit-client/dist/livekit-client.umd.js'});
      return {host,guest,key:new URL(host.url()).hash.slice(1)};
    });
    assert.equal(new Set(rooms.map(r=>r.key)).size,5);
    for(let index=1;index<=9;index++){
      await all(rooms,({guest,key})=>guest.evaluate(joinGuest,{key,index}));
      console.log('joined',5*(index+1));
    }
    for(let i=0;i<9;i++){
      await all(rooms,({guest})=>guest.evaluate(i=>window.guests[i].start(),i));
      console.log('microphones',5*(i+2));
    }
    await all(rooms,async({host,guest})=>{
      await guest.evaluate(()=>window.guests.forEach(g=>g.send({type:'consent',value:true})));
      await host.check('#consent');
      await host.waitForSelector('#record:enabled',{timeout:60000});
      await host.click('#record');
      await host.waitForSelector('#indicator:not(:empty)');
    });
    const pages=rooms.flatMap(r=>[r.host,r.guest]);
    const sample=()=>all(pages,p=>p.evaluate(()=>window.sample()));
    const before=await sample();
    console.log('recording');
    await sleep(60000);
    const after=await sample();
    const times=await all(rooms,async({host})=>{
      await host.click('#record');
      const link=host.locator('#downloads a').first();
      return link.evaluate(async a=>{
        const ctx=new OfflineAudioContext(1,1,16000);
        const data=await ctx.decodeAudioData(await (await fetch(a.href)).arrayBuffer());
        return [data.duration,window.elapsed,data.getChannelData(0).some(x=>Math.abs(x)>.001)];
      });
    });
    console.log('duration, wall, signal',times);
    const counts=after.map((obj,i)=>['out-audio','out-video','in-audio','in-video'].map(prefix=>
      Object.keys(obj).filter(k=>k.startsWith(prefix)&&obj[k]>before[i][k]).length));
    console.log('out audio/video, in audio/video',counts);
    counts.forEach((row,i)=>assert.deepEqual(row,i%2?[9,0,9,0]:[1,0,9,0]));
    assert(times.every(([duration,wall,signal])=>signal&&duration>=wall*.9));
    console.log('PASS');
  }finally{server.kill();await all(browsers,b=>b.close())}
}
run().catch(e=>{console.error(e);process.exitCode=1});
