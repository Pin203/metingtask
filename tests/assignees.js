const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage();
    await page.setContent(await readFile(require.resolve('../frontend/index.html'),'utf8'));
    console.log('Existing checks:',await page.evaluate(async()=> (await check()).length));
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
    console.log('Passed assignee review');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
