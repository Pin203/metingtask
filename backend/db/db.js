const {Client}=require('pg');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
async function run(){
  const connectionString=process.env.METING_DATABASE_URL;
  assert(connectionString,'Set METING_DATABASE_URL for MetingTask only');
  const db=new Client({connectionString});
  await db.connect();
  try{
    if(process.argv[2]==='init'){
      await db.query(readFileSync(__dirname+'/001.sql','utf8'));
      return;
    }
    await db.query('BEGIN');
    const {rows:[owner]}=await db.query("INSERT INTO meting.accounts(email,password_hash) VALUES($1,'fixture') RETURNING id",[randomUUID()+'@example.invalid']);
    await db.query("INSERT INTO meting.notes(account_id,title,body) VALUES($1,'Demo','Sample')",[owner.id]);
    await db.query("INSERT INTO meting.sessions(digest,account_id,expires_at) VALUES($1,$2,now())",[require('node:crypto').randomBytes(32),owner.id]);
    await db.query('DELETE FROM meting.accounts WHERE id=$1',[owner.id]);
    for(const table of ['sessions','notes']){
      assert.equal((await db.query('SELECT 1 FROM meting.'+table+' WHERE account_id=$1',[owner.id])).rowCount,0);
    }
    console.log('Account deletion removed its sessions and notes');
  }finally{
    try{ if(process.argv[2]!=='init') await db.query('ROLLBACK') }finally{await db.end()}
  }
}
run().catch(err=>{console.error(err.code || 'Check METING_DATABASE_URL and schema');process.exitCode=1});
