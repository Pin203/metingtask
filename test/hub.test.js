const test=require('node:test');
function checks(createHub){
  let n=0;
  const hub=createHub(()=>String(++n));
  function join(key='a'){
    const handlers={}, inbox=[];
    const socket={
      on:(k,f)=>handlers[k]=f, send:s=>inbox.push(JSON.parse(s)),
      close:code=>{socket.code=code;handlers.close()},
      emit:(type,data={})=>handlers.message(JSON.stringify({type,...data})),
      last:()=>inbox.at(-1),inbox
    };
    hub(socket);
    socket.emit('join',{key:key.repeat(36),name:'Person '+n});
    return socket;
  }
  const passed=[];
  function check(ok,label){
    if(!ok)throw Error(label);
    passed.push(label);
  }
  const a=join(), b=join(), c=join('b');
  a.emit('signal',{to:'3',data:'private'});
  check(c.inbox.length===2,'isolate signals');
  a.emit('signal',{to:'2',from:'3',data:'hello'});
  check(b.last().from==='1','reject forged sender');
  b.emit('chat',{text:' hi ',name:'Fake'});
  check(a.last().name==='Person 2' && a.last().text==='hi' && c.inbox.length===2,'room chat');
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
  a.close();
  check(b.last().host==='2' && !b.last().recording,'host departure');
  for(let i=0;i<5;i++)join();
  check(b.last().members.length===6 && join().code===4001,'capacity');
  return passed;
}
test('room policy',()=>checks(require('../hub')));
