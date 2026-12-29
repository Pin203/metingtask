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
  const server=fork(require.resolve('../backend/dist/main'),[],{silent:true,execArgv:['-r',require.resolve('./mailbox'),'-r',require.resolve('./google-provider')],env:{...process.env,
    METING_GOOGLE_ID:'client.invalid',METING_GOOGLE_SECRET:'dummy',
    METING_SMTP_HOST:'mail.invalid',METING_SMTP_USER:'test@example.invalid',METING_SMTP_PASSWORD:'dummy',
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
      await page.fill('#account > form [name=email]',email);
      await page.fill('#account > form [name=password]',password);
      if(register)await page.check('#account [type=checkbox]');
      await page.click('#account > form button');
      await page.getByText('Đăng xuất',{exact:true}).waitFor({timeout:6000});
      assert.equal(await page.textContent('#account summary'),email);
    }
    const a=await browser.newPage(), b=await browser.newPage();
    await login(a,accounts[0],true);
    const session=(await a.context().cookies(base+'/account/me')).find(c=>c.name==='mt_local_session');
    assert(session.httpOnly && session.sameSite==='Strict');
    const denied=await a.request.post(base+'/account/logout',{headers:{origin:'https://example.invalid'},data:{}});
    assert.equal(denied.status(),403);
    await a.click('#account > form button');
    await a.waitForSelector('#account > form [name=email]');
    const replay=await fetch(base+'/account/me',{headers:{cookie:session.name+'='+session.value}});
    assert.equal((await replay.json()).email,null);
    await login(a,accounts[0],false);
    await login(b,accounts[1],true);
    const mail=once(server,'message',{signal:AbortSignal.timeout(10000)});
    await a.click('#verification summary');
    await a.getByText('Gửi mã xác minh',{exact:true}).click();
    const [message]=await mail;
    assert.equal(message.email,accounts[0]);
    assert.match(message.code,/^[a-f0-9]{48}$/);
    const verify=page=>page.request.post(base+'/account/verify',{headers:{origin:base},data:{code:message.code}});
    assert.equal((await verify(b)).status(),400);
    await a.fill('#verification input',message.code);
    await a.getByText('Xác nhận mã',{exact:true}).click();
    await a.getByText('Đã xác minh email.',{exact:true}).waitFor();
    assert.equal((await verify(a)).status(),400);
    assert.equal((await db.query('SELECT id FROM meting.accounts WHERE email=$1 AND verified_at IS NOT NULL',[accounts[0]])).rowCount,1);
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
    const post=(action,data)=>a.request.post(base+'/account/'+action,{headers:{origin:base},data});
    const signIn=pass=>post('session',{email:accounts[0],password:pass,register:false});
    assert.equal((await signIn(password)).status(),201);
    const c=await browser.newPage();
    await c.goto(base);
    await c.click('#account summary');
    await c.click('#recovery summary');
    const nextMessage=once(server,'message',{signal:AbortSignal.timeout(10000)});
    await c.fill('#recovery [name=email]',accounts[0]);
    await c.getByText('Xin mã đặt lại',{exact:true}).click();
    const [{code}]=await nextMessage;
    const replacement=randomUUID();
    await c.fill('#recovery [name=code]',code);
    await c.fill('#recovery [name=password]',replacement);
    await c.getByText('Đổi mật khẩu',{exact:true}).click();
    await c.getByText(/Đã đổi mật khẩu/).waitFor();
    assert.equal((await (await a.request.get(base+'/account/me')).json()).email,null);
    assert.equal((await (await b.request.get(base+'/account/me')).json()).email,accounts[1]);
    assert.equal((await post('reset',{code,password})).status(),400);
    assert.equal((await signIn(password)).status(),401);
    assert.equal((await signIn(replacement)).status(),201);
    console.log('Passed verified email reset, revocation and replay denial');
    const google=await browser.newPage();
    accounts.push(randomUUID()+'@example.invalid');
    let callback;
    const sub=randomUUID();
    let email=accounts[0];
    let valid=false;
    await google.route('https://accounts.google.com/**',async route=>{
      const query=new URL(route.request().url()).searchParams;
      assert.equal(query.get('code_challenge_method'),'S256');
      assert(query.get('code_challenge'));
      const claims={nonce:query.get('nonce'),email,email_verified:valid,sub};
      callback=new URL(query.get('redirect_uri'));
      assert.equal(callback.origin,base);
      callback.searchParams.set('state',query.get('state'));
      callback.searchParams.set('code',Buffer.from(JSON.stringify(claims)).toString('base64url'));
      await route.fulfill({status:302,headers:{location:callback.href}});
    });
    async function signInGoogle(){
      await google.goto(base);
      await google.click('#account summary');
      await Promise.all([
        google.waitForEvent('framenavigated',f=>f.url()===base+'/' || f.url()===base+'/?login=failed'),
        google.getByText('Đăng nhập bằng Google',{exact:true}).click()
      ]);
      await google.waitForLoadState();
      return (await (await google.request.get(base+'/account/me')).json()).email;
    }
    valid=true;
    assert.equal(await signInGoogle(),null); // Never bind by email alone.
    email=accounts[2];
    valid=false;
    assert.equal(await signInGoogle(),null);
    valid=true;
    assert.equal(await signInGoogle(),email);
    await google.request.post(base+'/account/logout',{headers:{origin:base},data:{}});
    await google.request.get(callback.href);
    assert.equal((await (await google.request.get(base+'/account/me')).json()).email,null);
    assert.equal(await signInGoogle(),email);
    console.log('Passed Google flow with mocked identity provider');
    console.log('Passed registration, login, origin, logout and expiry');
  }finally{
    server.kill();
    await browser?.close();
    try{await db.query('DELETE FROM meting.accounts WHERE email=ANY($1)',[accounts])}
    finally{await db.end()}
  }
}
run().catch(err=>{console.error(err);process.exitCode=1});
