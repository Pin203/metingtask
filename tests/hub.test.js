const test=require('node:test');
function checks(createHub){
  let n=0, clock=0;
  const invites=new Map();
  const removed=[];
  const hub=createHub(()=>String(++n),(s,channel,id)=>{
    s.send(JSON.stringify({type:'welcome',channel,id}));
  },(channel,id)=>removed.push(id),()=>clock);
  function join(key='a',moderated=false,override,code){
    const handlers={}, inbox=[];
    const socket={
      on:(k,f)=>handlers[k]=f, send:s=>inbox.push(JSON.parse(s)),
      close:code=>{socket.code=code;handlers.close()},
      emit:(type,data={})=>handlers.message(JSON.stringify({type,...data})),
      last:()=>inbox.at(-1),inbox
    };
    hub(socket);
    socket.emit('join',{moderated,code,key:override ?? invites.get(key) ?? '',name:'Person '+n});
    if(!invites.has(key) && inbox[0]?.type==='invite')invites.set(key,inbox[0].key);
    return socket;
  }
  const passed=[];
  function check(ok,label){
    if(!ok)throw Error(label);
    passed.push(label);
  }
  const a=join(), b=join(), c=join('b');
  check(a.inbox[1].channel===b.inbox[1].channel && c.inbox[1].channel!==a.inbox[1].channel,'isolated SFU rooms');
  b.emit('chat',{text:' hi ',name:'Fake'});
  check(a.last().name==='Person 3' && a.last().text==='hi' && c.inbox.length===3,'room chat');
  b.emit('lock',{value:true});
  check(!a.last().locked,'guest cannot lock');
  a.emit('lock',{value:true});
  b.emit('lock',{value:false});
  check(b.last().locked && join().code===4001 && !c.last().locked,'only host unlocks own room');
  a.emit('lock',{value:false});
  check(!b.last().locked,'host unlocks');
  b.emit('hand',{value:true});
  check(a.last().members[1].hand && !a.last().members[0].hand,'raise own hand');
  a.emit('consent',{value:true});
  a.emit('record',{value:true});
  check(!a.last().recording,'require unanimous consent');
  b.emit('consent',{value:true});
  b.emit('record',{value:true});
  check(!a.last().recording,'host only');
  a.emit('record',{value:true});
  check(b.last().recording && join().code===4001,'lock during recording');
  const sessionId=b.last().sessionId;
  check(sessionId && sessionId===a.last().sessionId,'shared session');
  b.emit('clock',{sessionId,sent:42});
  check(b.last().sent===42 && b.last().elapsed>=0 && a.last().type==='room','private clock reply');
  b.emit('consent',{value:false});
  b.emit('clock',{sessionId,sent:43});
  check(b.last().type==='room' && !b.last().sessionId,'ignore stopped clock');
  check(!a.last().recording && a.last().members.every(x=>!x.consent),'revoke resets everyone');
  for(const s of [a,b])s.emit('consent',{value:true});
  a.emit('record',{value:true});
  check(a.last().sessionId!==sessionId,'fresh session');
  a.emit('lock',{value:true});
  a.close();
  check(b.last().host==='3' && removed.includes('1') && !b.last().recording,'host departure');
  check(b.last().locked && join().code===4001,'lock survives host transfer');
  b.emit('lock',{value:false});
  for(let i=0;i<49;i++)join();
  check(b.last().members.length===50 && join().code===4001,'capacity');
  const host=join('c',true), guest=join('c'), denied=join('c');
  check(guest.inbox.length===1 && guest.last().type==='waiting','no ticket or roster in queue');
  const [first,second]=host.last().guests;
  guest.emit('review',{id:first.id,allow:true});
  guest.emit('chat',{text:'not admitted'});
  check(guest.inbox.length===1 && host.last().type==='queue','pending client isolated');
  host.emit('lock',{value:true});
  host.emit('review',{id:first.id,allow:true});
  check(host.last().type==='reviewBlocked' && guest.inbox.length===1,'lock beats admission');
  host.emit('lock',{value:false});
  host.emit('review',{id:first.id,allow:true});
  check(guest.inbox[2].type==='welcome','admit once');
  guest.emit('review',{id:second.id,allow:true});
  check(denied.inbox.length===1,'member cannot approve');
  host.close();
  check(guest.last().guests[0].id===second.id,'queue follows host');
  guest.emit('review',{id:second.id,allow:false});
  check(denied.code===4002 && !guest.last().guests.length,'reject');
  const cancelled=join('c');
  cancelled.close();
  check(!guest.last().guests.length,'waiting guest disconnected');
  const waiting=join('c');
  guest.close();
  check(waiting.code===4002,'room closed');
  check(join('c').code===4003,'ended link cannot create room');
  const owner=join('d'), peer=join('d');
  peer.emit('rotate');
  check(!join('d').code,'guest cannot rotate');
  owner.emit('rotate');
  const fresh=owner.last().key;
  check(join('d').code===4003 && !join('d',false,fresh).code,'old revoked and new valid');
  clock+=3600000;
  check(join('d',false,fresh).code===4003,'one hour boundary');
  peer.emit('chat',{text:'still here'});
  check(owner.last().text==='still here','expiry only affects admission');
  const code='A'.repeat(24);
  const protectedHost=join('e',true,'',code);
  check(!JSON.stringify(protectedHost.inbox).includes(code),'no code in room data');
  check(join('e').code===4004,'code before queue');
  for(let i=0;i<11;i++)check(join('e',false,undefined,'B'.repeat(24)).code===4004,'wrong code');
  check(join('e',false,undefined,code).code===4005,'rate limit');
  clock+=60001;
  check(join('e',false,undefined,code).last().type==='waiting','code still requires approval');
  const lead=join('local'), localGuest=join('local');
  lead.emit('media',{mic:true});
  lead.emit('consent',{value:true,localTake:true});
  localGuest.emit('consent',{value:true});
  lead.emit('record',{value:true,localTake:true});
  check(!lead.last().recording,'local mode requires individual opt in');
  localGuest.emit('consent',{value:true,localTake:true});
  localGuest.emit('record',{value:true,localTake:true});
  check(!lead.last().recording,'only host can initiate local mode');
  lead.emit('record',{value:true,localTake:true});
  check(localGuest.last().localTake && localGuest.last().recording,'same mode for all');
  localGuest.emit('consent',{value:false});
  check(!lead.last().recording && lead.last().members.every(p=>!p.localTake),'stop local capture on withdrawal');
  return passed;
}
test('room policy',()=>checks(require('../backend/dist/hub').createHub));

function checkPages(subscribe){
  const groups=Array.from({length:49},()=>['microphone','camera','screen_share'].map(source=>({
    source,kind:source==='microphone'?'audio':'video',isDesired:false,
    setSubscribed(value){this.isDesired=value}
  })));
  for(let page=0;page<7;page++){
    groups.forEach((pubs,i)=>subscribe(pubs,Math.floor(i/8)===page));
    const active=groups.flat().filter(p=>p.isDesired);
    if(active.filter(p=>p.kind==='audio').length!==49 ||
       active.some(p=>p.source==='camera') ||
       active.filter(p=>p.kind==='video').length!==(page===6?1:8))throw Error('page '+page);
  }
  const camera=groups[0].slice(0,2);
  subscribe(camera,true);
  if(!camera[1].isDesired)throw Error('camera restore');
}
test('subscribe to audio across pages and prioritize screens',()=>checkPages(require('../frontend/subscriptions')));
