// Child process only. Replace token exchange and identity validation before Nest boots.
const assert=require('node:assert/strict');
const {OAuth2Client}=require('google-auth-library');
assert.equal(process.env.NODE_ENV,'test');
assert.equal(process.env.METING_GOOGLE_ID,'client.invalid');
OAuth2Client.prototype.getToken=async function({code,codeVerifier}){
  assert(codeVerifier);
  return {tokens:{id_token:code}};
};
OAuth2Client.prototype.verifyIdToken=async function({idToken,audience}){
  assert.equal(audience,'client.invalid');
  return {getPayload:()=>JSON.parse(Buffer.from(idToken,'base64url'))};
};
