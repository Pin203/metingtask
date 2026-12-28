const {chromium}=require('playwright');
const {Client}=require('pg');
const {randomUUID}=require('node:crypto');
const {fork}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');

async function run(){
  const connectionString=process.env.METING_DATABASE_URL;
  const url=new URL(connectionString);
  assert(url.hostname==='localhost' && url.searchParams.get('host')?.startsWith('/tmp/'),'Use isolated test PostgreSQL socket');
  const db=new Client({connectionString});
  await db.connect();
  const accounts=[randomUUID()+'@example.invalid',randomUUID()+'@example.invalid'];
  const password=randomUUID();
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,env:{...process.env,
    HOST:'127.0.0.1',PORT:'0',METING_LOCAL_ACCOUNTS:'1',NODE_ENV:'test',
    LIVEKIT_URL:'ws://127.0.0.1:7880',LIVEKIT_API_KEY:'test',LIVEKIT_API_SECRET:'test'}});
  let browser;
  try{
    const [msg]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
    const base='http://127.0.0.1:'+String(msg).trim().split(' ').pop();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
    async function login(page,email,register){
      await page.goto(base);
      await page.click('#account summary');
      await page.fill('#account [name=email]',email);
      await page.fill('#account [name=password]',password);
      if(register)await page.check('#account [type=checkbox]');
      await page.click('#account button');
      await page.getByText('Đăng xuất',{exact:true}).waitFor({timeout:6000});
      assert.equal(await page.textContent('#account summary'),email);
    }
    const a=await browser.newPage(), b=await browser.newPage();
    await login(a,accounts[0],true);
    const session=(await a.context().cookies(base+'/account/me')).find(c=>c.name==='mt_local_session');
    assert(session.httpOnly && session.sameSite==='Strict');
    const denied=await a.request.post(base+'/account/logout',{headers:{origin:'https://example.invalid'},data:{}});
    assert.equal(denied.status(),403);
    await a.click('#account button');
    await a.waitForSelector('#account [name=email]');
    const replay=await fetch(base+'/account/me',{headers:{cookie:session.name+'='+session.value}});
    assert.equal((await replay.json()).email,null);
    await login(a,accounts[0],false);
    await login(b,accounts[1],true);
    const notes=(page,email,action,id)=>page.request.post(base+'/account/notes',{
      headers:{origin:base},data:{email,action,id}
    });
    await a.fill('#title','Buổi thử');
    await a.fill('#source','Nội dung mẫu riêng');
    assert.deepEqual(await (await notes(a,accounts[0],'list')).json(),[]);
    a.once('dialog',d=>d.accept());
    await a.click('#history button:first-of-type');
    await a.getByText('Đã lưu biên bản.',{exact:true}).waitFor();
    const [note]=await (await notes(a,accounts[0],'list')).json();
    assert.equal(note.title,'Buổi thử');
    assert.deepEqual(await (await notes(b,accounts[1],'list')).json(),[]);
    for(const action of ['read','delete']){
      assert.equal((await notes(b,accounts[1],action,note.id)).status(),404);
      assert.equal((await notes(b,accounts[0],action,note.id)).status(),400);
    }
    await a.reload();
    await a.click('#account summary');
    await a.getByText('Tải lịch sử',{exact:true}).click();
    await a.getByRole('button',{name:/Buổi thử/}).click();
    assert.equal(await a.textContent('#history article p'),'Nội dung mẫu riêng');
    a.once('dialog',d=>d.accept());
    await a.getByText('Xóa bản lưu',{exact:true}).click();
    await a.getByText('Đã xóa bản lưu.',{exact:true}).waitFor();
    assert.equal((await notes(a,accounts[0],'read',note.id)).status(),404);
    console.log('Passed explicit save, cross-account denial, reload, read and delete');
    await db.query('UPDATE meting.sessions SET expires_at=now() WHERE account_id=(SELECT id FROM meting.accounts WHERE email=$1)',[accounts[0]]);
    assert.equal((await (await a.request.get(base+'/account/me')).json()).email,null);
    assert.equal((await (await b.request.get(base+'/account/me')).json()).email,accounts[1]);
    console.log('Passed registration, login, origin, logout and expiry');
  }finally{
    server.kill();
    await browser?.close();
    try{await db.query('DELETE FROM meting.accounts WHERE email=ANY($1)',[accounts])}
    finally{await db.end()}
  }
}
run().catch(err=>{console.error(err);process.exitCode=1});
