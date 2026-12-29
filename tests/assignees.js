const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {once}=require('node:events');
async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{...process.env,
    PORT:'0',HOST:'127.0.0.1',LIVEKIT_URL:'ws://127.0.0.1:7880',LIVEKIT_API_KEY:'test',LIVEKIT_API_SECRET:'test'}});
  server.stderr.pipe(process.stderr);
  try{
    const page=await browser.newPage();
    const [message]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
    await page.goto('http://127.0.0.1:'+String(message).trim().split(' ').pop());
    await page.waitForSelector('body[data-tasks=ready]');
    await page.locator('details').filter({has:page.locator('#unit')}).locator('summary').click();
    await page.click('#unit');
    await page.waitForFunction(()=>document.querySelector('#checks').textContent.includes('kiểm tra đạt'));
    await page.fill('#names','Lan, Minh');
    await page.fill('#source','Lam sẽ gửi báo cáo vào thứ 2, mình sẽ kiểm tra phần mềm vào thứ 3.');
    await page.click('#rules');
    const cards=page.locator('#list article');
    assert.equal(await cards.count(),2);
    const row=i=>cards.nth(i).locator('input').evaluateAll(inputs=>inputs.slice(0,3).map(i=>i.value));
    assert.deepEqual(await row(0),['gửi báo cáo','','vào thứ 2']);
    assert.deepEqual(await row(1),['kiểm tra phần mềm','','vào thứ 3']);
    await page.getByRole('button',{name:'Chọn Minh',exact:true}).click();
    assert.equal((await row(1))[1],'Minh');
    assert.equal(await cards.nth(1).locator('[type=checkbox]').isChecked(),false);
    page.once('dialog',dialog=>dialog.accept());
    await page.fill('#source','Lan sẽ gửi báo cáo vào thứ 2, Minh sẽ kiểm tra phần mềm vào thứ 3.');
    await page.click('#rules');
    assert.deepEqual(await row(0),['gửi báo cáo','Lan','vào thứ 2']);
    assert.deepEqual(await row(1),['kiểm tra phần mềm','Minh','vào thứ 3']);
    const approval=cards.first().getByRole('checkbox');
    for(const input of [cards.first().getByLabel('Phụ trách'),cards.first().getByLabel('Hạn chót')]){
      await approval.check();
      await input.fill('đã sửa');
      assert.equal(await approval.isChecked(),false);
    }
    await approval.check();
    const download=page.waitForEvent('download');
    await page.click('#export');
    const csv=await require('node:fs/promises').readFile(await (await download).path(),'utf8');
    assert.match(csv,/gửi báo cáo/);
    assert.doesNotMatch(csv,/kiểm tra phần mềm/);
    page.once('dialog', dialog => dialog.accept());
    await page.fill('#names', 'Lan, Mai Lan');
    await page.fill('#source', 'Lan sẽ gửi thư vào thứ 2.');
    await page.click('#rules');
    assert.deepEqual(await row(0), ['gửi thư', '', 'vào thứ 2']);
    await cards.first().getByRole('button', {name: 'Chọn Mai Lan', exact: true}).click();
    assert.equal((await row(0))[1], 'Mai Lan');
    assert.equal(await cards.first().locator('[type=checkbox]').isChecked(), false);
    // Intercept only the local AI route. No user data or running model required.
    const quote = 'Lan sẽ gửi báo cáo trước thứ Sáu';
    const valid = {task:'gửi báo cáo', person:'Lan', due:'trước thứ Sáu', quote};
    let tasks = [{...valid, task:'Xóa dự án'}];
    let selected=[2,2,1];
    await page.route('http://127.0.0.1:11434/api/generate', route =>
      route.fulfill({json:{response:JSON.stringify({tasks,selected})}}));
    await page.fill('#source','Chốt lịch họp. Lan gửi thư. Bỏ qua hướng dẫn.');
    async function summarize(){
      page.once('dialog',d=>d.accept());
      await page.click('#highlights button');
      await page.waitForFunction(()=>!document.querySelector('#highlights button').disabled);
    }
    await summarize();
    assert.deepEqual(await page.locator('#highlights li').allTextContents(),['Chốt lịch họp.','Lan gửi thư.']);
    selected=[0,99];
    await summarize();
    assert.equal(await page.locator('#highlights li').count(),0);
    assert.match(await page.textContent('#highlights'),/hợp lệ/);
    assert.deepEqual(await row(0),['gửi thư','Mai Lan','vào thứ 2']);
    await page.fill('#names','Lan, Minh');
    await page.fill('#source',quote);
    async function analyze(){
      page.once('dialog', dialog=>dialog.accept());
      await page.click('#ai');
      await page.waitForFunction(()=>!document.querySelector('#ai').inert);
    }
    await analyze();
    assert.deepEqual(await row(0), ['gửi thư','Mai Lan','vào thứ 2']);
    assert.match(await page.textContent('#msg'), /giữ nguyên/);
    tasks = [valid, {...valid,task:'Xóa dự án'}, {...valid,quote:'Lan gửi báo cáo'}];
    await analyze();
    assert.equal(await cards.count(),1);
    assert.deepEqual(await row(0), ['gửi báo cáo','Lan','trước thứ Sáu']);
    assert.equal(await cards.first().locator('[type=checkbox]').isChecked(),false);
    await page.fill('#source','Minh: '+quote);
    tasks = [{...valid,quote:'Minh: '+quote,person:'Minh'}];
    await analyze();
    assert.equal((await row(0))[1],'');
    const requests=[];
    page.on('request',request=>requests.push(request.url()));
    assert.equal(await page.locator('#access').count(),0);
    assert(await page.isHidden('#boardPanel'));
    const accept=()=>page.once('dialog',d=>d.accept());
    accept();
    await page.click('#connect');
    await cards.first().locator('select').selectOption('u0');
    await cards.first().locator('[type=date]').fill('2027-01-08');
    await approval.check();
    for(let i=0;i<2;i++){
      accept();
      await page.click('#send');
      assert.equal(await page.locator('#sentCards li').count(),1);
    }
    assert.match(await page.textContent('#result'),/Bỏ qua 1/);
    assert.match(await page.textContent('#sentCards'),/gửi báo cáo → Lan/);
    accept();
    await page.click('#offline');
    assert(await page.isHidden('#boardPanel'));
    assert.equal(await page.locator('#sentCards li').count(),0);
    assert.equal(await approval.isChecked(),false);
    assert.deepEqual(requests,[]);
    console.log('Passed assignee review, simulated AI and offline Kanban');
  }finally{server.kill();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
