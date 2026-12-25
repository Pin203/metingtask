const {chromium}=require('playwright');
const {fork}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
async function run(){
  assert(/^ws:\/\/(127\.0\.0\.1|localhost):\d+$/.test(process.env.LIVEKIT_URL),
    'Use a local LiveKit test server only');
  const server=fork(require.resolve('../server'),[],{silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:''}});
  let browser;
  try{
    const port=await new Promise((resolve,reject)=>{
      server.once('exit',()=>reject(Error('server failed')));
      server.stderr.pipe(process.stderr);
      server.stdout.once('data',line=>resolve(String(line).trim().split(' ').pop()));
    });
    browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
    async function enter(url,name){
      const ctx=await browser.newContext({permissions:['camera','microphone']});
      const page=await ctx.newPage();
      await page.goto(url);
      await page.fill('#name',name);
      await page.click('#enter');
      await page.waitForSelector('#meeting');
      return page;
    }
    const a=await enter('http://127.0.0.1:'+port+'/room.html','Lan');
    const b=await enter(a.url(),'Minh');
    for(const page of [a,b])await page.waitForFunction(()=>{
      const v=document.querySelectorAll('video')[1];
      return v?.videoWidth>0 && v.srcObject.getAudioTracks()[0]?.readyState==='live';
    });
    await b.click('#hand');
    await a.waitForFunction(()=>document.querySelector('#people').textContent.includes('✋'));
    await b.fill('#text','Lan sẽ gửi báo cáo');
    await b.click('#send button');
    await a.waitForSelector('#messages p');
    await a.check('#consent');
    assert(await a.isDisabled('#record'));
    await b.check('#consent');
    await a.check('#split');
    await a.click('#record');
    await b.waitForSelector('#indicator:not(:empty)');
    await b.waitForTimeout(2000);
    await b.uncheck('#consent');
    const download=a.waitForEvent('download');
    await a.waitForFunction(()=>document.querySelectorAll('#downloads a').length===3);
    await a.locator('#downloads a').first().click();
    assert((await fs.stat(await (await download).path())).size>0);
    await a.click('#append');
    const opened=a.context().waitForEvent('page');
    await a.click('#tasks');
    const tasks=await opened;
    assert.equal(await tasks.inputValue('#source'),'Minh: Lan sẽ gửi báo cáo');
    assert.equal(await tasks.inputValue('#names'),'Lan, Minh');
    await a.click('#leave');
    await b.waitForSelector('#record:visible');
    console.log('Passed two-peer call, consent, download, notes, host transfer');
  }finally{server.kill();await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
