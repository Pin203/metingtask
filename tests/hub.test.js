const test=require('node:test');
function checks(createHub){
  let n=0;
  const removed=[];
  const hub=createHub(()=>String(++n),(s,channel,id)=>{
    s.send(JSON.stringify({type:'welcome',channel,id}));
  },(channel,id)=>removed.push(id));
  function join(key='a',moderated=false){
    const handlers={}, inbox=[];
    const socket={
      on:(k,f)=>handlers[k]=f, send:s=>inbox.push(JSON.parse(s)),
      close:code=>{socket.code=code;handlers.close()},
      emit:(type,data={})=>handlers.message(JSON.stringify({type,...data})),
      last:()=>inbox.at(-1),inbox
    };
    hub(socket);
    socket.emit('join',{moderated,key:key.repeat(36),name:'Person '+n});
    return socket;
  }
  const passed=[];
  function check(ok,label){
    if(!ok)throw Error(label);
    passed.push(label);
  }
  const a=join(), b=join(), c=join('b');
  check(a.inbox[0].channel===b.inbox[0].channel && c.inbox[0].channel!==a.inbox[0].channel,'isolated SFU rooms');
  b.emit('chat',{text:' hi ',name:'Fake'});
  check(a.last().name==='Person 3' && a.last().text==='hi' && c.inbox.length===2,'room chat');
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
  b.emit('consent',{value:false});
  check(!a.last().recording && a.last().members.every(x=>!x.consent),'revoke resets everyone');
  for(const s of [a,b])s.emit('consent',{value:true});
  a.emit('record',{value:true});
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
  check(guest.inbox[1].type==='welcome','admit once');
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
