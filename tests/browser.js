const {chromium}=require('playwright');
const {fork}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
async function run(){
  assert(/^ws:\/\/(127\.0\.0\.1|localhost):\d+$/.test(process.env.LIVEKIT_URL),
    'Use a local LiveKit test server only');
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:''}});
  let browser;
  try{
    const port=await new Promise((resolve,reject)=>{
      server.once('exit',()=>reject(Error('server failed')));
      server.stderr.pipe(process.stderr);
      server.stdout.once('data',line=>resolve(String(line).trim().split(' ').pop()));
    });
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
    const base='http://127.0.0.1:'+port;
    assert.deepEqual(await (await fetch(base+'/health')).json(),{status:'ok'});
    for(const path of ['/package.json','/backend/src/main.ts','/.env']){
      assert.equal((await fetch(base+path)).status,404);
    }
    assert.equal((await fetch(base+'/room.html')).headers.get('x-frame-options'),'DENY');
    let interrupt;
    let roomCode;
    async function enter(url,name,host){
      const ctx=await browser.newContext({
        permissions:['camera','microphone'],
        ...(host ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true} : {})
      });
      const page=await ctx.newPage();
      if(process.env.WEAK_NETWORK==='1' && name==='Minh'){
        await page.setViewportSize({width:390,height:844});
        await require('./weak-network').watch(page);
      }
      if(name==='Thử lại')await page.routeWebSocket('**/signal',client=>{
        const upstream=client.connectToServer();
        let intentional=false;interrupt=async()=>{ intentional=true;
          await upstream.close();
          await client.close({code:1012,reason:'test restart'});
        };
        upstream.onClose((code,reason)=>{if(!intentional)return client.close({code,reason})});
      });
      await page.addInitScript(()=>{
        const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        window.deviceRequests=0;
        navigator.mediaDevices.getUserMedia=options=>{
          window.deviceRequests++;
          return get(options);
        };
      });
      await page.goto(url);
      await page.waitForSelector('#enter');
      assert.equal(await page.textContent('#enter'),url.includes('#')?'Tham gia':'Tạo phòng');
      await page.fill('#name','   ');
      assert(await page.isDisabled('#enter'));
      await page.uncheck('#wantCam');
      await page.uncheck('#wantMic');
      await page.getByText('Bạn sẽ chỉ nghe và xem.').waitFor();
      await page.check('#wantCam');
      await page.check('#wantMic');
      assert.equal(await page.evaluate(()=>window.deviceRequests),0);
      await page.fill('#name',name);
      if(!host){
        await page.check('#moderated');
        await page.check('#protect');
        roomCode=await page.inputValue('#createdCode');
        assert.equal(roomCode.length,24);
      }else{
        assert(!url.includes(roomCode));
        await page.fill('#roomCode',roomCode==='A'.repeat(24)?'B'.repeat(24):'A'.repeat(24));
        await page.click('#enter');
        await page.getByText('Mật mã thiếu hoặc sai.',{exact:true}).waitFor({timeout:5000});
        assert.equal(await page.evaluate(()=>window.deviceRequests),0);
        assert.equal(await page.inputValue('#name'),name);
        assert.equal(await page.inputValue('#roomCode'),'');
        assert(await page.isEnabled('#enter'));
        assert.equal(await host.locator('#guestRequests button').count(),0);
        await page.fill('#roomCode',roomCode);
      }
      await page.click('#enter');
      if(host){
        await page.waitForSelector('#waiting');
        assert.equal(await page.evaluate(()=>window.deviceRequests),0);
        await host.getByRole('button',{name:'Cho vào'}).click();
      }
      await page.waitForSelector('#meeting');
      assert.equal(await page.evaluate(()=>window.deviceRequests),1);
      return page;
    }
    const a=await enter('http://127.0.0.1:'+port+'/room.html','Lan');
    const b=await enter(a.url().replace('/room.html','/room'),'Minh',a);
    for(const page of [a,b])await page.waitForFunction(()=>{
      const v=document.querySelectorAll('video')[1];
      return v?.videoWidth>0 && v.srcObject.getAudioTracks()[0]?.readyState==='live';
    });
    const previous=a.url().split('#')[1];
    assert(await b.isHidden('#rotate'));
    a.once('dialog', dialog=>dialog.accept());
    await a.click('#rotate');
    await b.waitForFunction(old=>location.hash.slice(1)!==old,previous);
    assert.equal(b.url().split('#')[1],a.url().split('#')[1]);
    assert(await b.isHidden('#lockRoom'));
    await a.click('#lockRoom');
    await b.waitForSelector('#lockState:not(:empty)');
    await a.getByRole('button',{name:'Mở khóa phòng'}).click();
    await b.waitForSelector('#lockState:empty',{state:'attached'});
    for(const id of ['mic','cam']){
      const control=b.locator('#'+id);
      const initial=await control.textContent();
      await control.click();
      await b.waitForFunction(({id,initial})=>document.getElementById(id).textContent!==initial,{id,initial});
      await control.click();
      await b.waitForFunction(({id,initial})=>document.getElementById(id).textContent===initial,{id,initial});
    }
    if(process.env.WEAK_NETWORK==='1')await require('./weak-network').exercise(b);
    await b.click('#hand');
    await a.waitForFunction(()=>document.querySelector('#people').textContent.includes('✋'));
    await b.fill('#text','Lan sẽ gửi báo cáo');
    await b.click('#send button');
    await a.waitForSelector('#messages p');
    assert(await a.isHidden('#backupOption'));
    assert(!await b.isChecked('#backup'));
    await b.check('#backup');
    await a.check('#consent');
    assert(await a.isDisabled('#record'));
    await b.check('#consent');
    await b.evaluate(()=>{
      const Recorder=window.MediaRecorder;
      window.MediaRecorder=class extends Recorder {
        constructor(...args){
          super(...args);
          window.MediaRecorder=Recorder;
          const until=performance.now()+300;
          while(performance.now()<until){} // Simulate a slow guest device.
        }
      };
    });
    await a.check('#split');
    await a.click('#record');
    await b.waitForSelector('#indicator:not(:empty)');
    await b.waitForTimeout(2000);
    await b.uncheck('#consent');
    await a.waitForFunction(()=>document.querySelectorAll('#downloads a').length===3);
    await b.waitForSelector('#downloads a');
    assert.equal(await b.locator('#downloads a').count(),1);
    assert.match(await b.textContent('#downloads'),/Micro của tôi/);
    assert(!await b.isChecked('#backup'));
    const first=await b.getAttribute('#downloads a','download');
    assert.match(first,/^meeting-[a-f0-9-]+_backup-[a-f0-9-]+_\d+ms_[a-f0-9]+\./);
    assert(parseInt(first.split('_')[2])>=290);
    const files=await a.locator('#downloads a').evaluateAll(links=>links.map(l=>l.download));
    assert(files.every(f=>f.split('_')[0]===first.split('_')[0] && !f.includes('unsynced')));
    assert(files.some(f=>f.includes(first.split('_')[1].replace('backup-','track-'))));
    for(const label of ['Bản ghi nhóm','Lan ·','Minh ·']){
      const link=a.locator('#downloads section').filter({hasText:label}).locator('a');
      const decoded=await link.evaluate(async el=>{
        const data=await (await fetch(el.href)).arrayBuffer();
        const ctx=new OfflineAudioContext(1,1,16000);
        const bytes=data.byteLength; // decodeAudioData detaches the input buffer.
        const buffer=await ctx.decodeAudioData(data);
        return {seconds:buffer.duration,bytes,
          signal:buffer.getChannelData(0).some(x=>Math.abs(x)>0.001)};
      });
      assert(decoded.seconds>1 && decoded.signal,label);
      const download=a.waitForEvent('download');
      await link.click();
      assert.equal((await fs.stat(await (await download).path())).size,decoded.bytes);
      console.log(label,decoded);
    }
    await a.check('#persistGroup');
    await a.evaluate(()=>{
      const add=IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add=function(row,...args){
        if(this.name==='parts' && row.seq===1){
          IDBObjectStore.prototype.add=add;
          throw new DOMException('Simulated quota','QuotaExceededError');
        }
        return add.call(this,row,...args);
      };
    });
    // A host-initiated stop must not carry the guest's opt-in into a later take.
    await b.check('#backup');
    await a.check('#consent');
    await b.check('#consent');
    await a.click('#record');
    await b.waitForSelector('#indicator:not(:empty)');
    await a.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('đầy. Đã lưu 1 đoạn'));
    await b.waitForTimeout(1200);
    await a.click('#record');
    await b.waitForFunction(()=>document.querySelectorAll('#downloads a').length===2);
    assert(!await b.isChecked('#backup'));
    await a.waitForFunction(()=>document.querySelectorAll('#downloads a').length===6);
    const latest=a.locator('#downloads section').filter({hasText:'Bản ghi nhóm'}).last();
    assert(await latest.locator('a').evaluate(async el=>{
      const bytes=await (await fetch(el.href)).arrayBuffer();
      return (await new OfflineAudioContext(1,1,16000).decodeAudioData(bytes)).duration>1.5;
    }));
    await a.click('#recovery summary');
    await a.click('#recover');
    await a.locator('#savedAudio section').filter({hasText:'1 đoạn'}).waitFor();
    const second=await b.locator('#downloads a').nth(1).getAttribute('download');
    assert.notEqual(first.split('_')[0],second.split('_')[0]);
    // Both microphones must be saved at source without a mixed recording.
    await a.check('#localTake');
    await a.check('#consent');
    await b.check('#consent');
    await a.waitForFunction(()=>document.querySelector('#approval').textContent.includes('2/2 đồng ý'));
    assert(await a.isDisabled('#record'));
    await b.uncheck('#consent');
    await b.check('#localTake');
    await b.check('#consent');
    await a.click('#record');
    await b.waitForSelector('#indicator:not(:empty)');
    await a.waitForTimeout(2200);
    await b.uncheck('#consent');
    const filesLocal=[];
    const localLinks=[];
    for(const [page,count] of [[a,7],[b,3]]){
      await page.waitForFunction(n=>document.querySelectorAll('#downloads a').length===n,count);
      await page.waitForFunction(()=>!document.querySelector('#indicator').textContent);
      assert(!await page.isChecked('#localTake'));
      const file=await page.locator('#downloads a').last().evaluate(async link=>{
        const data=await (await fetch(link.href)).arrayBuffer();
        const audio=await new OfflineAudioContext(1,1,16000).decodeAudioData(data);
        return {name:link.download,duration:audio.duration,sound:audio.getChannelData(0).some(v=>Math.abs(v)>.001)};
      });
      assert(file.duration>1 && file.sound);
      assert.match(file.name,/_backup-/);
      filesLocal.push(file.name);
      const box=page.locator('#downloads section').last();
      await box.getByText(/Tệp dài/).waitFor();
      await box.getByRole('button',{name:/Whisper/}).click();
      await box.getByText(/Rời phòng trước/).waitFor();
      localLinks.push(box.locator('a'));
    }
    assert.equal(filesLocal[0].split('_')[0],filesLocal[1].split('_')[0]);
    assert.notEqual(filesLocal[0].split('_')[1],filesLocal[1].split('_')[1]);
    if(process.env.TEST_REMIX==='1'){
      const dir=await fs.mkdtemp('/tmp/meting-mix-');
      try{
        const paths=filesLocal.map(name=>dir+'/'+name);
        for(const [i,link] of localLinks.entries()){
          const bytes=await link.evaluate(async el=>Array.from(new Uint8Array(await (await fetch(el.href)).arrayBuffer())));
          await fs.writeFile(paths[i],Buffer.from(bytes));
        }
        require('node:child_process').execFileSync(process.execPath,['scripts/remix.mjs',dir+'/mix.wav',...paths]);
        assert((await fs.stat(dir+'/mix.wav')).size>32000);
        console.log('Passed offline remix');
      }finally{await fs.rm(dir,{recursive:true,force:true})}
    }
    console.log('Passed local capture on host and guest');
    await a.click('#append');
    const opened=a.context().waitForEvent('page');
    await a.click('#tasks');
    const tasks=await opened;
    await tasks.waitForSelector('body[data-tasks=ready]');
    assert.equal(await tasks.inputValue('#source'),'Minh: Lan sẽ gửi báo cáo');
    assert.equal(await tasks.inputValue('#names'),'Lan, Minh');
    await a.click('#leave');
    await b.waitForSelector('#record:visible');
    await b.getByText('Lan đã rời phòng.',{exact:true}).waitFor();
    await b.click('#append');
    assert(!(await b.inputValue('#memo')).includes('đã rời phòng'));
    assert.equal(await b.evaluate(async()=> (await indexedDB.databases()).some(x=>x.name==='meeting-mic')),false);
    const c=await enter(b.url(),'Mai',b);
    assert(!await b.isChecked('#persistGroup'));
    await b.check('#persistGroup');
    await c.check('#backup');
    assert(!await c.isChecked('#persistMic'));
    await c.check('#persistMic');
    await c.check('#consent');
    await b.check('#consent');
    await b.click('#record');
    await c.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('2 đoạn'));
    await c.reload();
    await b.waitForFunction(()=>!document.querySelector('#persistGroup').checked);
    await b.reload();
    await b.waitForSelector('#enter');
    await b.click('#recovery summary');
    await b.click('#recover');
    const group=b.locator('#savedAudio a');
    assert.match(await group.getAttribute('download'),/_group_/);
    assert(await group.evaluate(async el=>{
      const data=await (await fetch(el.href)).arrayBuffer();
      const buffer=await new OfflineAudioContext(1,1,16000).decodeAudioData(data);
      return buffer.duration>1 && buffer.getChannelData(0).some(x=>Math.abs(x)>0.001);
    }));
    const other=await c.context().newPage();
    await other.goto(base+'/room');
    await other.waitForSelector('#enter');
    await other.click('#recovery summary');
    await other.click('#recover');
    await other.waitForFunction(()=>document.querySelector('#savedAudio').textContent.includes('Chưa có'));
    await other.close();
    await c.waitForSelector('#enter');
    await c.click('#recovery summary');
    await c.click('#recover');
    const recovered=c.locator('#savedAudio a');
    const duration=await recovered.evaluate(async link=>{
      const data=await (await fetch(link.href)).arrayBuffer();
      return (await new OfflineAudioContext(1,1,16000).decodeAudioData(data)).duration;
    });
    assert(duration>1);
    c.once('dialog',d=>d.accept());
    await c.click('#savedAudio button');
    await recovered.waitFor({state:'detached'});
    await c.click('#recover');
    await c.waitForFunction(()=>document.querySelector('#savedAudio').textContent.includes('Chưa có'));
    console.log('Recovered seconds after reload',duration);
    const d=await enter(base+'/room','Thử lại');
    await d.check('#autoRetry');
    await d.check('#consent');
    await d.click('#record');
    await d.waitForSelector('#indicator:not(:empty)');
    await d.waitForTimeout(1300);
    await interrupt();
    await d.waitForSelector('#retry');
    await d.waitForFunction(()=>document.querySelector('#status').textContent.includes('Không thể vào lại'));
    assert(await d.isHidden('#meeting'));
    assert.equal(await d.evaluate(()=>window.deviceRequests),1);
    await d.waitForTimeout(1500);
    assert(await d.isHidden('#meeting'));
    console.log('Passed two-peer call, consent, download, notes, host transfer');
  }finally{server.kill();await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
