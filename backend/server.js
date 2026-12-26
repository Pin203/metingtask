'use strict';
const {createServer} = require('node:http');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {randomUUID} = require('node:crypto');
const {WebSocketServer} = require('ws');
const {dirname}=require('node:path');
const {AccessToken,RoomServiceClient}=require('livekit-server-sdk');
const {LIVEKIT_URL:url,LIVEKIT_API_KEY:key,LIVEKIT_API_SECRET:secret}=process.env;
if(!url || !key || !secret || !/^wss?:\/\//.test(url))
  throw Error('Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET');
const admin=new RoomServiceClient(url.replace(/^ws/,'http'),key,secret);
async function admit(socket,channel,id){
  try{
    const token=new AccessToken(key,secret,{identity:id,ttl:'2m'});
    token.addGrant({roomJoin:true,room:channel,canPublish:true,canSubscribe:true,canPublishData:false});
    const jwt=await token.toJwt();
    if(socket.readyState===1)socket.send(JSON.stringify({type:'welcome',id,url,jwt}));
  }catch{socket.close(1011)}
}
const hub=require('./hub')(randomUUID,admit,(channel,id)=>{
  admin.removeParticipant(channel,id).catch(e=>{
    // A graceful SDK disconnect can beat the WebSocket close callback.
    if(e.status===404 && e.code==='not_found')return;
    console.warn('LiveKit removeParticipant failed',e.status,e.code);
  });
});
const files = new Map(['index.html','room.html','room.js','room.css','subscriptions.js','voice.js'].map(name=>[
  '/'+name,readFileSync(join(__dirname,'..','frontend',name))
]));
for(const file of ['lobby.js','lobby.css']){
  files.set('/'+file,readFileSync(join(__dirname,'..','frontend','dist',file)));
}
files.set('/livekit.js',readFileSync(join(dirname(require.resolve('livekit-client')),'livekit-client.umd.js')));
const server = createServer((req,res)=>{
  const path = req.url === '/' ? '/index.html' : req.url;
  if(!files.has(path)) return res.writeHead(404).end();
  const type = path.endsWith('.html') ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript';
  res.writeHead(200, {'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});
  res.end(files.get(path));
});
const wss = new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false});
server.on('upgrade',(req,socket,head)=>{
  const origin = process.env.PUBLIC_ORIGIN || 'http://'+req.headers.host;
  if(req.url!='/signal' || req.headers.origin!==origin) return socket.destroy();
  wss.handleUpgrade(req,socket,head,ws=>{
    ws.alive=true;
    ws.on('pong',()=>{ws.alive=true});
    hub(ws);
  });
});
setInterval(()=>{
  for(const ws of wss.clients){
    if(!ws.alive){ws.terminate();continue}
    ws.alive=false;ws.ping();
  }
},15000).unref();
server.listen(Number(process.env.PORT || 4173),process.env.HOST || '127.0.0.1',()=>{
  console.log('metingtask listening on port',server.address().port);
});
