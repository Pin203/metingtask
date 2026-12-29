import * as LivekitClient from 'livekit-client';
import subscriptions from '../subscriptions';
import {transcribe} from '../voice';

export function setupMeeting(update){
const $=id=>document.getElementById(id);
const peers=new Map(), names=new Set(), chat=[];
let local, ws, me, room, display, audio, recorder, ended=false;
const key=location.hash.slice(1);
const invited=!!location.hash;
$('rotate').onclick=()=>{
  if(confirm('Hủy liên kết cũ và các yêu cầu đang chờ?'))send('rotate');
};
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
const {Room,RoomEvent:E,Track}=LivekitClient;
const call=new Room({dynacast:true});
let page=0, pending, connected=false, mix, inputs=new Map();
const pageSize=8;
function ready(){
  return connected && room.members.every(m=>m.id===me ||
    (call.remoteParticipants.has(m.id) && (!m.mic || peers.get(m.id)?.stream.getAudioTracks().length)));
}
function controls(){
  const ok=ready();
  $('record').disabled=!room.recording && (!ok || !room.members.every(m=>m.consent));
  $('record').textContent=room.recording?'Dừng ghi':'Ghi âm nhóm';
  $('status').textContent=ok?'Đã kết nối · LiveKit':'Đang kết nối thành viên…';
  $('indicator').textContent=room.recording?'● Đang ghi âm':'';
}
const stems=new Map();
let separate=false, busy=false, began=0;
function endStem(id){
  const r=stems.get(id);
  stems.delete(id);
  if(r?.state==='recording')r.stop();
}
function recordStem(id,t){
  endStem(id);
  if(!separate || !t || !mix)return;
  const person=room.members.find(m=>m.id===id);
  if(!person)return;
  const label=person.name+' · '+id.slice(0,6);
  const offset=Math.floor((Date.now()-began)/1000);
  const chunks=[];
  try{
    const r=new MediaRecorder(new MediaStream([t]));
    r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    r.onerror=()=>line('downloads','Lỗi thu riêng '+label);
    r.onstop=()=>{
      if(chunks.length)offerRecording(new Blob(chunks,{type:r.mimeType}),label,offset);
    };
    r.start(1000);
    stems.set(id,r);
  }catch{line('downloads','Không thể thu riêng '+label)}
}
function offerRecording(blob,label='',offset=0){
  const box=line('downloads','','section');
  const title=document.createElement('strong');
  title.textContent=label?label+' · từ giây '+offset:'Bản ghi nhóm';
  const player=document.createElement('audio');
  const link=document.createElement('a');
  link.href=player.src=URL.createObjectURL(blob);
  link.download='meeting-'+Date.now()+'-'+crypto.randomUUID().slice(0,6)+
    (blob.type.includes('mp4')?'.m4a':blob.type.includes('ogg')?'.ogg':'.webm');
  link.textContent='Tải bản ghi ('+Math.ceil(blob.size/1024)+' KB)';
  player.controls=true;
  player.preload='metadata';
  const button=document.createElement('button');
  button.textContent='Phiên âm bằng Whisper trên máy này';
  const feedback=document.createElement('p');
  feedback.setAttribute('role','status');
  box.append(title,player,link,document.createElement('br'),button,feedback);
  button.onclick=async()=>{
    if(busy){feedback.textContent='Hãy chờ bản đang xử lý.';return}
    if(blob.size>16000000){
      feedback.textContent='Bản ghi lớn hơn 16 MB. Tải xuống để xử lý ngoại tuyến.';
      return;
    }
    if(!confirm('Chuyển bản ghi và danh sách tên thành viên sang dịch vụ Whisper bạn chạy tại 127.0.0.1:8080 trên máy này?'))return;
    busy=button.disabled=true;
    feedback.textContent='Đang chép lời…';
    try{
      const text=await transcribe(blob,[...names]);
      const draft=document.createElement('textarea');
      draft.rows=4;
      draft.value=text;
      draft.setAttribute('aria-label','Duyệt lời thoại '+label);
      const add=document.createElement('button');
      add.textContent='Thêm lời đã duyệt vào biên bản';
      add.onclick=()=>{
        if(!draft.value.trim())return;
        $('memo').value=[$('memo').value,draft.value.trim()].filter(Boolean).join('\n');
        add.disabled=draft.disabled=true;
        feedback.textContent='Đã thêm vào biên bản.';
      };
      feedback.textContent='Kiểm tra tên người nhận việc và hạn. Người nói có thể giao việc cho người khác.';
      box.append(draft,add);
    }catch{
      button.disabled=false;
      feedback.textContent='Chưa chép được lời. Kiểm tra whisper-server, quyền mạng cục bộ, định dạng và âm thanh.';
    }finally{busy=false}
  };
}
function routeAudio(id,stream){
  const t=stream.getAudioTracks()[0];
  const old=inputs.get(id);
  if(!mix || old?.track===t)return;
  recordStem(id,t);
  old?.node.disconnect();
  inputs.delete(id);
  if(t){
    const node=audio.createMediaStreamSource(new MediaStream([t]));
    node.connect(mix);
    inputs.set(id,{track:t,node});
  }
}
function refresh(){
  if(!room || ended)return;
  const pages=Math.max(1,Math.ceil(peers.size/pageSize));
  page=Math.max(0,Math.min(page,pages-1));
  $('page').textContent=(page+1)+' / '+pages;
  $('prev').disabled=page===0;
  $('next').disabled=page===pages-1;
  let i=0;
  for(const [id,p] of peers){
    const visible=Math.floor(i++/pageSize)===page;
    p.fig.hidden=!visible;
    const remote=call.remoteParticipants.get(id);
    const pubs=Array.from(remote?.trackPublications.values()||[]);
    const selected=subscriptions(pubs,visible);
    for(const t of p.stream.getTracks())if(!selected.includes(t))p.stream.removeTrack(t);
    for(const t of selected)if(!p.stream.getTrackById(t.id))p.stream.addTrack(t);
    routeAudio(id,p.stream);
  }
  controls();
}
$('prev').onclick=()=>{page--;refresh()};
$('next').onclick=()=>{page++;refresh()};
$('sound').onclick=async()=>{
  await call.startAudio();
  for(const v of document.querySelectorAll('video'))v.play().catch(()=>{});
};
for(const event of [E.ParticipantConnected,E.ParticipantDisconnected,E.TrackPublished,
  E.TrackUnpublished,E.TrackSubscribed,E.TrackUnsubscribed]){
  call.on(event,()=>queueMicrotask(refresh));
}
call.on(E.Disconnected,()=>leave('Đã mất kết nối LiveKit.'));
call.on(E.Reconnecting,()=>{
  connected=false;
  stop();
  send('consent',{value:false});
  refresh();
});
call.on(E.Reconnected,()=>{connected=true;refresh()});
let devices;
async function connect(m){
  $('waiting').hidden=true;
  const {name,audio,video}=devices;
  try{
    local=video||audio?await navigator.mediaDevices.getUserMedia({video,audio}):new MediaStream();
  }catch{
    return leave('Không mở được thiết bị. Hãy kiểm tra quyền camera và micro.');
  }
  if(ended){local.getTracks().forEach(t=>t.stop());return}
  tile(local,name+' · Bạn',true);
  media();
  me=m.id;
  await call.connect(m.url,m.jwt,{autoSubscribe:false});
  if(ended)return call.disconnect();
  for(const t of local.getTracks()){
    await call.localParticipant.publishTrack(t,{
      source:t.kind==='audio'?Track.Source.Microphone:Track.Source.Camera,
      simulcast:true
    });
  }
  connected=true;
  if(pending)await receive(pending);
}
function stop(){
  separate=false;
  for(const id of stems.keys())endStem(id);
  if(recorder?.state==='recording') recorder.stop();
  recorder=null;
  for(const {node} of inputs.values())node.disconnect();
  inputs.clear();
  mix=null;
}
function start(){
  began=Date.now();
  separate=$('split').checked;
  mix=audio.createMediaStreamDestination();
  routeAudio(me,local);
  for(const [id,p] of peers)routeAudio(id,p.stream);
  if(!inputs.size)throw Error('Không có micro');
  const destination=mix;
  const r=new MediaRecorder(mix.stream), parts=[];
  r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  r.onerror=()=>send('record',{value:false});
  r.onstop=()=>{
    destination.stream.getTracks().forEach(t=>t.stop());
    if(!parts.length)return line('downloads','Không thu được dữ liệu.');
    const blob=new Blob(parts,{type:r.mimeType});
    offerRecording(blob);
  };
  r.start(500);
  recorder=r;
}
async function receive(m){
  if(ended)return;
  if(m.type==='invite'){
    history.replaceState(null,'','#'+m.key);
    $('expires').textContent='Hạn mời: '+new Date(m.expires).toLocaleString('vi-VN');
    $('copy').textContent='Sao chép liên kết';
    return;
  }
  if(m.type==='waiting'){
    $('lobby').hidden=true;
    $('waiting').hidden=false;
    return;
  }
  if(m.type==='reviewBlocked'){
    $('status').textContent='Chưa thể nhận khách khi phòng đầy, đang khóa hoặc ghi âm.';
    return;
  }
  if(m.type==='queue'){
    $('guestQueue').hidden=!m.guests.length;
    $('guestRequests').replaceChildren();
    for(const {id,name} of m.guests){
      const item=line('guestRequests',name+' · '+id.slice(0,6)+' ');
      for(const allow of [true,false]){
        const button=document.createElement('button');
        button.textContent=allow?'Cho vào':'Từ chối';
        button.onclick=()=>send('review',{id,allow});
        item.append(button);
      }
    }
    return;
  }
  if(m.type==='welcome')return connect(m);
  if(m.type==='chat'){
    const msg=m.name+': '+m.text;
    chat.push(msg);
    line('messages',msg).scrollIntoView({block:'nearest'});
    return;
  }
  if(m.type!=='room')return;
  if(!me){pending=m;return}
  room=m;
  if(!m.recording)stop();
  $('lobby').hidden=true;
  $('meeting').hidden=$('notes').hidden=false;
  $('size').textContent=m.members.length+'/50';
  $('people').replaceChildren();
  for(const [id,p] of peers){
    if(!m.members.some(x=>x.id===id)){
      line('messages',p.name+' đã rời phòng.');
      peers.delete(id);p.fig.remove();
    }
  }
  for(const member of m.members){
    names.add(member.name);
    line('people',member.name+(member.hand?' ✋':'')+(member.id===m.host?' · Chủ phòng':'')+
      (member.mic?'':' · Tắt mic')+(member.cam?'':' · Tắt hình')+(member.consent?' · Đồng ý ghi':''));
    if(member.id===me){
      $('consent').checked=member.consent;
      update({hand:member.hand});
    }
    else if(!peers.has(member.id)){
      const stream=new MediaStream();
      peers.set(member.id,{name:member.name,stream,fig:tile(stream,member.name)});
    }
  }
  $('rotate').hidden=$('lockRoom').hidden=m.host!==me;
  $('lockRoom').textContent=m.locked?'Mở khóa phòng':'Khóa phòng';
  $('lockState').textContent=m.locked?'Phòng đã khóa · Người mới không thể vào.':'';
  $('approval').textContent=m.members.filter(x=>x.consent).length+'/'+m.members.length+' đồng ý';
  $('splitOption').hidden=$('record').hidden=m.host!==me;
  $('split').disabled=m.recording;
  refresh();
  if(m.host===me && m.recording && !recorder){
    try{if(!ready())throw Error();start()}catch{
      stop();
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
  call.disconnect();
  ws?.close();
  $('meeting').hidden=$('waiting').hidden=$('lobby').hidden=true;
  $('indicator').textContent='';
  $('status').textContent=reason+' Tải lại để tham gia lại.';
}
function media(){
  const mic=!!track('audio')?.enabled, cam=!!track('video')?.enabled;
  update({mic,cam,hasMic:!!track('audio'),hasCam:!!track('video')});
  return {mic,cam};
}
$('cancelWait').onclick=()=>leave('Đã hủy yêu cầu.');
async function joinRoom({name,audio,video,moderated,code,onRetry}){
  if(ended)throw Error('Disconnected');
  try{
    devices={name,audio,video};
    ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/signal');
    ws.onopen=()=>{
      send('join',{name,key,moderated,code,mic:audio,cam:video});
      code='';
    };
    let chain=Promise.resolve();
    ws.onmessage=e=>{
      chain=chain.then(()=>receive(JSON.parse(e.data))).catch(()=>leave('Lỗi kết nối phòng.'));
    };
    ws.onclose=e=>{
      if(ended)return;
      if(!me && (e.code===4004 || e.code===4005)){
        onRetry(e.code===4004?'Mật mã thiếu hoặc sai.':'Quá nhiều lần nhập sai. Vui lòng đợi một phút.');
        return;
      }
      const reasons={
        4001:'Phòng đã khóa, đầy hoặc đang ghi âm.',
        4002:'Yêu cầu bị từ chối hoặc phòng đã đóng.',
        4003:'Liên kết hết hạn hoặc phòng đã đóng. Hãy xin liên kết mới.'
      };
      leave(reasons[e.code] || 'Đã ngắt kết nối.');
    };
  }catch{
    local?.getTracks().forEach(t=>t.stop());
    throw Error('Unable to join');
  }
}

function toggle(kind){
  const t=track(kind);
  if(!t || ended)return;
  t.enabled=!t.enabled;
  send('media',media());
}
async function share(next){
  if(display){
    await call.localParticipant.unpublishTrack(display);
    display.stop();
  }
  display=next;
  if(next && local.getVideoTracks()[0])local.getVideoTracks()[0].enabled=false;
  $('tiles').querySelector('video').srcObject=next?new MediaStream([next]):local;
  update({sharing:!!next});
  send('media',media());
  if(next){
    try{await call.localParticipant.publishTrack(next,{source:Track.Source.ScreenShare})}
    catch(e){next.stop();display=null;await share(null);throw e}
  }
}
async function screen(){
  try{
    if(display){await share(null);return}
    const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
    const next=stream.getVideoTracks()[0];
    if(ended)return next.stop();
    next.onended=()=>share(null);
    await share(next);
  }catch{$('status').textContent='Chưa chia sẻ được màn hình.'}
};
$('lockRoom').onclick=()=>send('lock',{value:!room.locked});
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
const dispose=()=>leave('Đã rời phòng.');
window.addEventListener('pagehide',dispose);
return {
  invited,join:joinRoom,toggle,screen,
  hand:value=>send('hand',{value}),
  dispose(){
    window.removeEventListener('pagehide',dispose);
    dispose();
  }
};
}
