'use strict';
const $=id=>document.getElementById(id);
const peers=new Map(), names=new Set(), chat=[];
let local, ws, me, room, display, audio, recorder, ended=false;
const key=location.hash.slice(1)||crypto.randomUUID();
if(location.hash) $('enter').textContent='Tham gia';
location.hash=key;
function send(type,data={}){
  if(ws?.readyState===1) ws.send(JSON.stringify({type,...data}));
}
function line(parent,text,tag='p'){
  const el=document.createElement(tag);
  el.textContent=text;
  $(parent).append(el);
  return el;
}
function tile(stream,name,self=false){
  const fig=line('tiles','','figure');
  const video=document.createElement('video');
  video.autoplay=true;
  video.playsInline=true;
  video.muted=self;
  video.controls=!self;
  video.srcObject=stream;
  fig.append(video);
  const label=document.createElement('figcaption');
  label.textContent=name;
  fig.append(label);
  return fig;
}
const track=kind=>kind==='video'&&display?display:local.getTracks().find(t=>t.kind===kind);
function controls(){
  const ready=[...peers.values()].every(p=>p.pc.connectionState==='connected');
  $('record').disabled=!room.recording && (!ready || !room.members.every(m=>m.consent));
  $('record').textContent=room.recording?'Dừng ghi':'Ghi âm nhóm';
  $('status').textContent=ready?'Đã kết nối':'Đang kết nối thành viên…';
  $('indicator').textContent=room.recording?'● Đang ghi âm':'';
}
async function addPeer(member){
  const pc=new RTCPeerConnection({iceServers:[]});
  const stream=new MediaStream();
  const p={pc,stream,fig:tile(stream,member.name),ice:[]};
  peers.set(member.id,p);
  pc.ontrack=e=>stream.addTrack(e.track);
  pc.onicecandidate=e=>{
    if(e.candidate) send('signal',{to:member.id,data:{candidate:e.candidate}});
  };
  pc.onconnectionstatechange=()=>{
    if(ended || !peers.has(member.id))return;
    controls();
    if(['failed','disconnected'].includes(pc.connectionState)){
      $('status').textContent='Mất kết nối với '+member.name+'. Hãy vào lại phòng.';
      if(room.recording)send('consent',{value:false});
    }
  };
  if(me<member.id){
    for(const kind of ['audio','video'])
      pc.addTransceiver(track(kind)||kind,{direction:'sendrecv',streams:[local]});
    await pc.setLocalDescription(await pc.createOffer());
    send('signal',{to:member.id,data:{description:pc.localDescription}});
  }
}
async function signal({from,data}){
  const p=peers.get(from);
  if(!p || !data)return;
  const {pc,ice}=p;
  if(data.candidate){
    if(!pc.remoteDescription)ice.push(data.candidate);
    else await pc.addIceCandidate(data.candidate);
    return;
  }
  if(!data.description || pc.remoteDescription)return;
  await pc.setRemoteDescription(data.description);
  if(data.description.type==='offer'){
    for(const t of pc.getTransceivers()){
      t.direction='sendrecv';
      await t.sender.replaceTrack(track(t.receiver.track.kind)||null);
    }
    await pc.setLocalDescription(await pc.createAnswer());
    send('signal',{to:from,data:{description:pc.localDescription}});
  }
  for(const candidate of ice)await pc.addIceCandidate(candidate);
}
function stop(){
  if(recorder?.state==='recording') recorder.stop();
  recorder=null;
}
function start(){
  const mix=audio.createMediaStreamDestination();
  const inputs=[];
  for(const stream of [local,...Array.from(peers.values(),p=>p.stream)]){
    if(!stream.getAudioTracks().length)continue;
    const input=audio.createMediaStreamSource(stream);
    input.connect(mix);
    inputs.push(input);
  }
  if(!inputs.length)throw Error('Không có micro');
  const r=new MediaRecorder(mix.stream), parts=[];
  r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  r.onerror=()=>send('record',{value:false});
  r.onstop=()=>{
    inputs.forEach(node=>node.disconnect());
    mix.stream.getTracks().forEach(t=>t.stop());
    if(!parts.length)return line('downloads','Không thu được dữ liệu.');
    const blob=new Blob(parts,{type:r.mimeType});
    const a=line('downloads','Tải bản ghi ('+blob.size+' bytes)','a');
    a.href=URL.createObjectURL(blob);
    a.download='meeting-'+Date.now()+(r.mimeType.includes('mp4')?'.m4a':r.mimeType.includes('ogg')?'.ogg':'.webm');
    const player=line('downloads','','audio');
    player.controls=true;
    player.src=a.href;
  };
  r.start(500);
  recorder=r;
}
async function receive(m){
  if(ended)return;
  if(m.type==='welcome'){me=m.id;return}
  if(m.type==='signal')return signal(m);
  if(m.type==='chat'){
    const msg=m.name+': '+m.text;
    chat.push(msg);
    line('messages',msg).scrollIntoView({block:'nearest'});
    return;
  }
  if(m.type!=='room')return;
  room=m;
  if(!m.recording)stop();
  $('lobby').hidden=true;
  $('meeting').hidden=$('notes').hidden=false;
  $('size').textContent=m.members.length+'/6';
  $('people').replaceChildren();
  for(const [id,p] of peers){
    if(!m.members.some(x=>x.id===id)){
      peers.delete(id);p.pc.close();p.fig.remove();
    }
  }
  for(const member of m.members){
    names.add(member.name);
    line('people',member.name+(member.id===m.host?' · Chủ phòng':'')+
      (member.mic?'':' · Tắt mic')+(member.cam?'':' · Tắt hình')+(member.consent?' · Đồng ý ghi':''));
    if(member.id===me)$('consent').checked=member.consent;
    else if(!peers.has(member.id))await addPeer(member);
  }
  $('approval').textContent=m.members.filter(x=>x.consent).length+'/'+m.members.length+' đồng ý';
  $('record').hidden=m.host!==me;
  controls();
  if(m.host===me && m.recording && !recorder){
    try{start()}catch{
      send('record',{value:false});
      $('noteStatus').textContent='Không ghi được. Kiểm tra micro và trình duyệt.';
    }
  }
}
function leave(reason){
  if(ended)return;
  ended=true;
  stop();
  audio?.close();
  display?.stop();
  local?.getTracks().forEach(t=>t.stop());
  for(const p of peers.values())p.pc.close();
  ws?.close();
  $('meeting').hidden=true;
  $('indicator').textContent='';
  $('status').textContent=$('hint').textContent=reason+' Tải lại để tham gia lại.';
}
function media(){
  const mic=!!track('audio')?.enabled, cam=!!track('video')?.enabled;
  $('mic').textContent=mic?'Tắt mic':'Bật mic';
  $('cam').textContent=cam?'Tắt hình':'Bật hình';
  $('mic').disabled=!track('audio');
  $('cam').disabled=!track('video');
  return {mic,cam};
}
$('join').onsubmit=async e=>{
  e.preventDefault();
  const name=$('name').value.trim();
  if(!name)return;
  $('enter').disabled=true;
  try{
    const video=$('wantCam').checked, audio=$('wantMic').checked;
    local=video||audio?await navigator.mediaDevices.getUserMedia({video,audio}):new MediaStream();
    tile(local,name+' · Bạn',true);
    ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/signal');
    ws.onopen=()=>send('join',{name,key,...media()});
    let chain=Promise.resolve();
    ws.onmessage=e=>{
      chain=chain.then(()=>receive(JSON.parse(e.data))).catch(()=>leave('Lỗi kết nối phòng.'));
    };
    ws.onclose=e=>leave(e.code===4001?'Phòng đầy hoặc đang ghi âm.':'Đã ngắt kết nối.');
  }catch{
    local?.getTracks().forEach(t=>t.stop());
    $('hint').textContent='Không mở được thiết bị. Kiểm tra quyền hoặc bỏ chọn micro và camera.';
    $('enter').disabled=false;
  }
};
for(const [id,kind] of [['mic','audio'],['cam','video']]){
  $(id).onclick=()=>{
    const t=track(kind);
    t.enabled=!t.enabled;
    send('media',media());
  };
}
async function share(next){
  display?.stop();
  display=next;
  const video=track('video');
  $('tiles').querySelector('video').srcObject=next?new MediaStream([next]):local;
  $('screen').textContent=next?'Dừng chia sẻ':'Chia sẻ màn hình';
  send('media',media());
  for(const {pc} of peers.values()){
    const tx=pc.getTransceivers().find(t=>t.receiver.track.kind==='video');
    if(tx)await tx.sender.replaceTrack(video||null);
  }
}
$('screen').onclick=async()=>{
  try{
    if(display){await share(null);return}
    const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
    const next=stream.getVideoTracks()[0];
    if(ended)return next.stop();
    next.onended=()=>share(null);
    await share(next);
  }catch{$('status').textContent='Chưa chia sẻ được màn hình.'}
};
$('consent').onchange=e=>send('consent',{value:e.target.checked});
$('record').onclick=async()=>{
  if(room.recording){send('record',{value:false});return}
  try{
    audio??=new AudioContext();
    await audio.resume();
    send('record',{value:true});
  }catch{$('status').textContent='Trình duyệt không hỗ trợ ghi âm.'}
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Đã sao chép'}
  catch{$('status').textContent='Sao chép địa chỉ trên thanh trình duyệt.'}
};
$('send').onsubmit=e=>{
  e.preventDefault();send('chat',{text:$('text').value});$('text').value='';
};
$('append').onclick=()=>{
  $('memo').value=[$('memo').value,...chat.splice(0)].filter(Boolean).join('\n');
};
$('tasks').onclick=()=>{
  const source=$('memo').value.trim();
  if(!source){$('noteStatus').textContent='Thêm biên bản trước khi phân việc.';return}
  const tab=window.open('about:blank','_blank');
  if(!tab){$('noteStatus').textContent='Hãy cho phép mở tab mới.';return}
  tab.opener=null;
  tab.sessionStorage.setItem('meeting',JSON.stringify({source,names:[...names]}));
  tab.location.replace('/');
};
$('leave').onclick=()=>leave('Đã rời phòng.');
window.addEventListener('pagehide',()=>leave('Đã rời phòng.'));
