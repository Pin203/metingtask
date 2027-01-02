const {chromium}=require('playwright');
const {fork}=require('node:child_process');
const assert=require('node:assert/strict');
async function run(){
  assert(/^ws:\/\/(127\.0\.0\.1|localhost):\d+$/.test(process.env.LIVEKIT_URL),
    'Use a local LiveKit test server only');
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:''}});
  const browsers=[];
  try{
    const port=await new Promise((resolve,reject)=>{
      server.once('exit',()=>reject(Error('server failed')));
      server.stderr.pipe(process.stderr);
      server.stdout.once('data',line=>resolve(String(line).trim().split(' ').pop()));
    });
    const launch=()=>chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
    const audioOnly=process.env.AUDIO_ONLY==='1';
    const focus=!audioOnly && process.env.FOCUS_VIDEO==='1';
    const started=Date.now();
    const seconds=Number(process.env.MEETING_SECONDS || 60);
    assert(Number.isInteger(seconds) && seconds>=5);
    async function enter(url,index){
      const browser=process.env.SEPARATE_BROWSERS==='1' || !browsers.length
        ? await launch() : browsers[0];
      if(!browsers.includes(browser))browsers.push(browser);
      const page=await browser.newPage({permissions:['camera','microphone']});
      if(process.env.LOW_VIDEO==='1'){
        await page.addInitScript(()=>{
          const devices=navigator.mediaDevices;
          const get=devices.getUserMedia.bind(devices);
          devices.getUserMedia=options=>get({...options,video:options.video ?
            {width:{max:320},height:{max:240},frameRate:{max:10}} : false});
        });
      }
      await page.goto(url);
      await page.fill('#name','Peer'+index);
      await page.setChecked('#wantCam',!audioOnly);
      await page.check('#wantMic');
      await page.click('#enter');
      await page.waitForSelector('#meeting');
      if(focus)await page.check('#focusVideo');
      return page;
    }
    const host=await enter('http://127.0.0.1:'+port+'/room',0);
    const pages=[host];
    for(let i=1;i<10;i++) pages.push(await enter(host.url(),i));
    if(focus){
      // Distribute subscriptions so all ten cameras have a receiver.
      for(const [i,p] of pages.entries()){
        await p.waitForFunction(()=>document.querySelector('#size').textContent==='10/50');
        await p.evaluate(n=>{
          for(let j=0;j<n;j++)document.querySelector('#next').click();
        },i===9?0:i);
      }
    }
    async function checkMedia(page, visible=audioOnly?0:focus?1:8){
      await page.waitForFunction(count=>{
        const remote=[...document.querySelectorAll('video')].slice(1);
        return remote.length===9 &&
          remote.every(v=>v.srcObject?.getAudioTracks()[0]?.readyState==='live') &&
          remote.filter(v=>v.offsetWidth && v.videoWidth && v.srcObject?.getVideoTracks()[0]?.readyState==='live').length===count;
      },visible,{timeout:60000});
    }
    const checkAll=()=>Promise.all(pages.map(p=>checkMedia(p)));
    await checkAll();
    console.log('10 publishers and receivers ready in ms',Date.now()-started);
    console.log('Remote cameras per viewer',audioOnly?0:focus?1:8);
    await host.click('#next');
    await checkMedia(host,audioOnly?0:1);
    await host.click('#prev');
    await checkMedia(host);
    const localTake=process.env.LOCAL_TAKE==='1';
    if(localTake)await Promise.all(pages.map(p=>p.check('#localTake')));
    // Each room broadcast can redraw checkboxes before our own acknowledgement.
    await Promise.all(pages.map(p=>p.click('#consent')));
    await Promise.all(pages.map(p=>p.waitForFunction(
      ()=>document.querySelector('#approval').textContent.startsWith('10/10 đồng ý') &&
          document.querySelector('#consent').checked
    )));
    const backup=!localTake && process.env.MIC_BACKUP==='1';
    if(backup)await Promise.all(pages.slice(1).map(p=>p.check('#backup')));
    if(!localTake)await host.check('#split');
    await host.click('#record');
    await Promise.all(pages.map(p=>p.waitForSelector('#indicator:not(:empty)')));
    const recordingStart=Date.now();
    const end=Date.now()+seconds*1000;
    while(Date.now()<end){
      await host.waitForTimeout(Math.min(10000,end-Date.now()));
      await checkAll();
    }
    const elapsed=(Date.now()-recordingStart)/1000;
    console.log("Recording window (seconds)",elapsed);
    const failed=[];
    await pages[9].uncheck('#consent');
    if(localTake)await Promise.all(pages.map(p=>p.waitForSelector('#downloads a')));
    else await host.waitForFunction(()=>document.querySelectorAll('#downloads a').length===11);
    console.log('Audio clock warning (seconds)',await host.locator('#downloads [data-lag]').evaluateAll(rows=>rows.map(row=>row.dataset.lag)));
    const checks=localTake?pages.map(page=>({page,label:'Micro của tôi'})):['Bản ghi nhóm',...pages.map((_,i)=>'Peer'+i+' ·')].map(label=>({page:host,label}));
    if(backup)for(const page of pages.slice(1))checks.push({page,label:'Micro của tôi'});
    for(const [i,{page,label}] of checks.entries()){
      const link=page.locator('#downloads section').filter({hasText:label}).locator('a');
      const decoded=await link.evaluate(async el=>{
        const data=await (await fetch(el.href)).arrayBuffer();
        const ctx=new OfflineAudioContext(1,1,16000);
        const bytes=data.byteLength; // decodeAudioData detaches the input buffer.
        const buffer=await ctx.decodeAudioData(data);
        // Scan the whole timeline. One audible sample is insufficient evidence.
        const samples=buffer.getChannelData(0);
        let quiet=0,longest=0,signal=false;
        for(let j=0;j<samples.length;j++){
          if(Math.abs(samples[j])>0.001){signal=true;quiet=0}
          else if(++quiet>longest)longest=quiet;
        }
        return {seconds:buffer.duration,bytes,signal,quietSeconds:longest/buffer.sampleRate};
      });
      console.log(i,label,JSON.stringify(decoded));
      if(decoded.seconds<elapsed*0.9 || !decoded.signal || decoded.quietSeconds>5) failed.push(i+":"+label);
    }
    assert.deepEqual(failed,[],"Short or silent recordings: "+failed.join(", "));
  }finally{
    server.kill();
    await Promise.all(browsers.map(b=>b.close()));
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
