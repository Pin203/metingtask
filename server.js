'use strict';
const {createServer} = require('node:http');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {randomUUID} = require('node:crypto');
const {WebSocketServer} = require('ws');
const hub = require('./hub')(randomUUID);
const files = new Map(['index.html','room.html','room.js','room.css'].map(name=>[
  '/'+name,readFileSync(join(__dirname,name))
]));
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
