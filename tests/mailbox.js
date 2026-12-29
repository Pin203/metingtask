// Only preloaded into the isolated child process in accounts.js.
const assert=require('node:assert/strict');
assert.equal(process.env.NODE_ENV,'test');
require('nodemailer').createTransport=options=>{
  assert.equal(options.host,'mail.invalid');
  assert.equal(options.secure,true);
  return {async sendMail({to,text}){
    assert(to.address.endsWith('@example.invalid'));
    process.send({email:to.address,code:text.split('\n').at(-1)});
  }};
};
