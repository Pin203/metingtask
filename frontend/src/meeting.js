import clockLag from '../recording-clock';
import {recovery} from './recovery';
import * as LivekitClient from 'livekit-client';
import subscriptions from '../subscriptions';
import {transcribe} from '../voice';

export function setupMeeting(update){
const $=id=>document.getElementById(id);
const peers=new Map(), names=new Set(), chat=[];
let local, ws, me, room, display, audio, recorder, ended=false;
const key=location.hash.slice(1);
const invited=!!location.hash;
let saveRecording=recovery(key||crypto.randomUUID());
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
const call=new Room({
  dynacast:true,
  publishDefaults:{audioPreset:LivekitClient.AudioPresets.speech}
});
let page=0, pending, connected=false, mix, inputs=new Map();
let pageSize=8;
$('focusVideo').onchange=()=>{
  const first=page*pageSize;
  pageSize=$('focusVideo').checked?1:8;
  page=Math.floor(first/pageSize);
  refresh();
};
function ready(){
  return connected && room.members.every(m=>m.id===me ||
    (call.remoteParticipants.has(m.id) && (!m.mic || peers.get(m.id)?.stream.getAudioTracks().length)));
}
function controls(){
  const ok=ready();
  const localMode=$('localTake').checked;
  const canStart=localMode ? connected && room.members.every(m=>m.localTake) && room.members.some(m=>m.mic) : ok;
  $('record').disabled=!room.recording && (!canStart || !room.members.every(m=>m.consent));
  $('record').textContent=room.recording?'Dừng ghi':localMode?'Ghi trên từng máy':'Ghi âm nhóm';
  $('status').textContent=ok?'Đã kết nối · LiveKit':'Đang kết nối thành viên…';
  $('indicator').textContent=room.recording?(room.localTake?'● Đang ghi trên từng máy':'● Đang ghi âm'):'';
}
const stems=new Map();
let separate=false, busy=false, timeline;
function markRecording(source){
  const clock=timeline, start=performance.now();
  return ()=>{
    const ms=Math.max(0,Math.round(start-clock.origin));
    return {ms, file:'meeting-'+clock.id+'_'+source+'_'+ms+'ms_'+crypto.randomUUID().slice(0,6),
      synced:clock.synced};
  };
}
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
  const chunks=[];
  try{
    const r=new MediaRecorder(new MediaStream([t]));
    const mark=markRecording("track-"+id);
    r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    r.onerror=()=>line('downloads','Lỗi thu riêng '+label);
    r.onstop=()=>{
      if(chunks.length)offerRecording(new Blob(chunks,{type:r.mimeType}),label,mark());
    };
    r.start(1000);
    stems.set(id,r);
  }catch{line('downloads','Không thể thu riêng '+label)}
}
async function checkLocalDuration(box,blob,elapsed){
  const result=document.createElement('p');
  result.setAttribute('role','status');
  box.append(result);
  result.textContent='Thời gian ghi '+elapsed.toFixed(1)+' giây. Chưa xác minh thời lượng tệp.';
  // Bound memory use on phones. Large recordings must be checked offline.
  if(blob.size>8000000 || elapsed>300)return;
  try{
    const ctx=new OfflineAudioContext(1,1,16000);
    const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());
    result.textContent='Tệp dài '+decoded.duration.toFixed(1)+' / '+elapsed.toFixed(1)+' giây.';
    if(clockLag(elapsed,decoded.duration)){
      result.setAttribute('role','alert');
      result.textContent+=' Có thể thiếu tiếng. Hãy nghe lại trước khi ghép và phiên âm.';
    }
  }catch{ /* Keep the unverified message and original download. */ }
}
function offerRecording(blob,label,timing,elapsed){
  const box=line('downloads','','section');
  const title=document.createElement('strong');
  title.textContent=(label||'Bản ghi nhóm')+' · phiên '+timing.file.slice(8,16)+
    ' · '+(timing.synced?'khoảng ':'chưa đồng bộ, tạm tính ')+timing.ms+' ms';
  const player=document.createElement('audio');
  const link=document.createElement('a');
  link.href=player.src=URL.createObjectURL(blob);
  link.download=timing.file+(timing.synced?'':'_unsynced')+
    (blob.type.includes('mp4')?'.m4a':blob.type.includes('ogg')?'.ogg':'.webm');
  link.textContent='Tải bản ghi ('+Math.ceil(blob.size/1024)+' KB)';
  player.controls=true;
  player.preload='metadata';
  const button=document.createElement('button');
  button.textContent='Phiên âm bằng Whisper trên máy này';
  const feedback=document.createElement('p');
  feedback.setAttribute('role','status');
  box.append(title,player,link,document.createElement('br'),button,feedback);
  if(elapsed!==undefined)void checkLocalDuration(box,blob,elapsed);
  button.onclick=async()=>{
    if(!ended){feedback.textContent='Rời phòng trước khi phiên âm để tránh làm gián đoạn cuộc họp.';return}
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
let retrying=false, attempt=0, retryTimer;
const reopen=new Set();
call.on(E.Disconnected,()=>{if(!retrying)leave('Đã mất kết nối LiveKit.')});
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
let backup;
function stopBackup(){
  if(backup?.state==='recording'){backup.stopTime=performance.now();backup.stop()}
  if(backup)$('backup').checked=false;
  if(backup)resetSave();
  backup=null;
}
function backupMic(){
  const mic=local.getAudioTracks()[0];
  if(backup || !connected || ended || !room?.recording || !room.members.every(m=>m.consent))return;
  const localMode=room.localTake;
  const fail=()=>{
    if(localMode && room?.localTake){
      $('localTake').checked=false;
      send('consent',{value:false});
      line('downloads','Lỗi ghi micro. Đã yêu cầu dừng phiên ghi trên từng máy.');
    }
  };
  if(localMode){
    if(!$('localTake').checked){fail();return}
    if(!mic || mic.readyState!=='live'){
      if(room.members.some(m=>m.id===me && m.mic))fail();
      return;
    }
  }else if(!mic || !$('backup').checked || room.host===me)return;
  try{
    const parts=[];
    const own=new MediaRecorder(new MediaStream([mic]));
    const started=performance.now();
    const mark=markRecording('backup-'+me);
    const persist=saveRecording(mark);
    own.ondataavailable=e=>{
      if(e.data.size){parts.push(e.data);persist(e.data)}
    };
    own.onerror=()=>{if(backup===own)fail();line('downloads','Lỗi thu micro.');};
    own.onstop=()=>{
      if(backup===own)fail();
      if(parts.length)offerRecording(new Blob(parts,{type:own.mimeType}),'Micro của tôi',mark(),localMode?((own.stopTime??performance.now())-started)/1000:undefined);
      else line('downloads','Không thu được dữ liệu micro.');
    };
    own.start(1000);
    $('persistMic').disabled=true;
    backup=own;
  }catch{fail();line('downloads','Thiết bị không hỗ trợ ghi micro.')}
}
// Stop local capture immediately, even when the server response is delayed.
$('consent').addEventListener('change',e=>{
  if(!e.target.checked){stopBackup();resetSave();$('backup').checked=false}
});
function resetSave(){
  $('persistMic').checked=false;
  $('persistMic').disabled=true;
}
$('localTake').onchange=()=>{
  if(!$('localTake').checked && !$('backup').checked)resetSave();
  else $('persistMic').disabled=false;
  controls();
};
$('backup').onchange=()=>{
  if(!$('backup').checked){stopBackup();resetSave()}
  else $('persistMic').disabled=false;
};
function stop(){
  stopBackup();
  separate=false;
  for(const id of stems.keys())endStem(id);
  if(recorder)$('persistGroup').checked=false;
  if(recorder?.state==='recording') recorder.stop();
  recorder=null;
  for(const {node} of inputs.values())node.disconnect();
  inputs.clear();
  mix=null;
}
function start(){
  separate=$('split').checked;
  mix=audio.createMediaStreamDestination();
  routeAudio(me,local);
  for(const [id,p] of peers)routeAudio(id,p.stream);
  if(!inputs.size)throw Error('Không có micro');
  const destination=mix;
  const audioClock=audio;
  const started=performance.now(), audioStart=audioClock.currentTime;
  let warning, peak=0;
  const checkClock=()=>{
    const seconds=(performance.now()-started)/1000;
    const lag=clockLag(seconds,audioClock.currentTime-audioStart);
    if(lag<=peak)return;
    peak=lag;
    if(!warning){
      warning=line('downloads','','p');
      warning.setAttribute('role','alert');
    }
    const rounded=lag.toFixed(1);
    if(warning.dataset.lag===rounded)return;
    warning.dataset.lag=rounded;
    warning.textContent='Đồng hồ âm thanh từng chậm khoảng '+rounded+
      ' giây. Bản nhóm có thể thiếu tiếng. Hãy giảm camera và đối chiếu với bản micro trước khi chép lời.';
  };
  const r=new MediaRecorder(mix.stream), parts=[];
  const mark=markRecording("group");
  const persist=saveRecording(mark,true);
  r.ondataavailable=e=>{
    if(e.data.size){parts.push(e.data);persist(e.data)}
    checkClock();
  };
  r.onerror=()=>send('record',{value:false});
  r.onstop=()=>{
    destination.stream.getTracks().forEach(t=>t.stop());
    if(!parts.length)return line('downloads','Không thu được dữ liệu.');
    const blob=new Blob(parts,{type:r.mimeType});
    offerRecording(blob,'',mark());
  };
  r.start(500);
  recorder=r;
}
let compact=false;
let cameraChanges=Promise.resolve();
function adjustCamera(size){
  const camera=local?.getVideoTracks()[0];
  const next=size>=8;
  if(!camera || next===compact)return;
  compact=next;
  // Camera configuration must never block a consent withdrawal.
  cameraChanges=cameraChanges.then(async()=>{
    if(ended || compact!==next)return;
    await camera.applyConstraints(next ? {
      width:{ideal:160}, height:{ideal:120}, frameRate:{ideal:5,max:5}
    } : {});
    $('cameraMode').textContent=next?'Camera tiết kiệm khi phòng có từ 8 người.':'';
  }).catch(()=>{
    $('cameraMode').textContent='Thiết bị không hỗ trợ điều chỉnh camera.';
  });
}
async function receive(m){
  if(ended)return;
  if(m.type==='invite'){
    history.replaceState(null,'','#'+m.key);
    saveRecording=recovery(m.key);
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
  if(m.recording && timeline?.id!==m.sessionId){
    timeline={id:m.sessionId,origin:performance.now(),synced:false};
  }
  if(!m.recording && timeline){
    $('localTake').checked=false;
    resetSave();
  }
  if(!m.recording)timeline=null;
  room=m;
  attempt=0;
  $('retry').hidden=true;
  if(!m.recording)stop();
  adjustCamera(m.members.length);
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
      $('localTake').disabled=member.consent;
      if(member.consent && !member.localTake)$('localTake').checked=false;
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
  if($('localTake').checked)$('approval').textContent+=' · '+m.members.filter(x=>x.localTake).length+'/'+m.members.length+' ghi riêng (cần ít nhất một mic bật)';
  $('persistGroup').disabled=m.recording || $('localTake').checked;
  $('groupOption').hidden=$('splitOption').hidden=$('record').hidden=m.host!==me;
  $('split').disabled=m.recording || $('localTake').checked;
  $('backupOption').hidden=m.host===me || !local.getAudioTracks().length;
  $('backup').disabled=m.localTake || (m.recording && !$('backup').checked);
  if(!m.recording && $('localTake').checked)$('persistMic').disabled=false;
  if(m.recording)backupMic();
  refresh();
  if(m.host===me && m.recording && !m.localTake && !recorder){
    try{if(!ready())throw Error();start()}catch{
      stop();
      send('record',{value:false});
      $('noteStatus').textContent='Không ghi được. Kiểm tra micro và trình duyệt.';
    }
  }
  // Recorder construction can block the event loop and inflate round-trip time.
  if(timeline && timeline.sent===undefined){
    timeline.sent=performance.now();
    send('clock',{sessionId:timeline.id,sent:timeline.sent});
  }
}
function leave(reason){
  if(ended)return;
  ended=true;
  clearTimeout(retryTimer);
  $('retry').hidden=true;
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
  update({mic,cam,hasMic:!!track('audio')||reopen.has('audio'),hasCam:!!track('video')||reopen.has('video')}); return {mic,cam};
}
$('cancelRetry').onclick=()=>leave('Đã hủy kết nối lại.');
async function retrySignal(name){
  retrying=true;
  $('meeting').hidden=true;
  $('retry').hidden=false;
  $('status').textContent='Đang kết nối lại. Mic và camera đã tắt.';
  stop();
  $('consent').checked=$('backup').checked=$('persistGroup').checked=false;
  resetSave();
  for(const t of local.getTracks()){
    reopen.add(t.kind);
    t.stop();
  }
  local=new MediaStream();
  display?.stop();
  display=null;
  $('screen').textContent='Chia sẻ màn hình';
  $('tiles').replaceChildren();devices={name,audio:false,video:false};
  for(const peer of peers.values())peer.fig.remove();
  peers.clear();
  room=pending=me=timeline=null;
  connected=false;
  await call.disconnect();
  if(ended)return;
  retrying=false;
  retryTimer=setTimeout(()=>{
    if(ended)return;
    try{openSignal(name)}catch{leave('Không thể mở kết nối.')}
  },1000*2**attempt++);
}
function openSignal(name,moderated,code,onRetry){
    const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/signal');
    ws.onopen=()=>{if(!ended && socket===ws)send('join',{name,key:location.hash.slice(1),moderated,code,mic:devices.audio,cam:devices.video});code=''};
    let chain=Promise.resolve();
    ws.onmessage=e=>{
      if(ended || ws!==socket)return;
      // Estimate the server start on this device before queued UI work runs.
      const received=performance.now();
      const message=JSON.parse(e.data);
      if(message.type==='clock'){
        if(timeline && timeline.id===message.sessionId && timeline.sent===message.sent){
          // A delayed clock reply cannot move the start past the initial recording notice.
          timeline.origin=Math.min(timeline.origin,(received+message.sent)/2-message.elapsed);
          timeline.synced=true;
        }
        return;
      }
      chain=chain.then(()=>socket===ws && receive(message)).catch(()=>leave('Lỗi kết nối phòng.'));
    };
    socket.onclose=e=>{
      if(ended || ws!==socket)return;
      if([1006,1012,1013].includes(e.code) && (room || attempt) && attempt<4 &&
         $('autoRetry').checked && !display){
        ws=null;
        retrySignal(name).catch(()=>leave('Không thể kết nối lại.'));
      }else if(!attempt && !me && (e.code===4004 || e.code===4005)){
        onRetry(e.code===4004?'Mật mã thiếu hoặc sai.':'Quá nhiều lần nhập sai. Vui lòng đợi một phút.');
      }else leave('Không thể vào lại. Hãy mở liên kết còn hạn và nhập mật mã nếu cần.');
    };
}
$('cancelWait').onclick=()=>leave('Đã hủy yêu cầu.');
async function joinRoom({name,audio,video,moderated,code,onRetry}){
  if(ended)throw Error('Disconnected');
  try{
    devices={name,audio,video};openSignal(name,moderated,code,onRetry);
  }catch{
    local?.getTracks().forEach(t=>t.stop());
    throw Error('Unable to join');
  }
}

async function toggle(kind){const id=kind==='audio'?'mic':'cam';
    const t=track(kind);
    if(!t && reopen.has(kind)){
      const stream=local;
      let next;
      $(id).disabled=true;
      try{
        [next]=(await navigator.mediaDevices.getUserMedia({[kind]:true})).getTracks();
        if(ended || stream!==local || track(kind)){next.stop();return}
        stream.addTrack(next);
        await call.localParticipant.publishTrack(next,{
          source:kind==='audio'?Track.Source.Microphone:Track.Source.Camera,
          simulcast:true
        });
        if(ended || stream!==local){next.stop();return}
        reopen.delete(kind);
        if(kind==='audio')$('backupOption').hidden=room.host===me;
      }catch{
        if(next){next.stop();stream.removeTrack(next)}
        $('status').textContent='Không mở được thiết bị. Hãy kiểm tra quyền truy cập.';
      }finally{media()}
    }else if(t)t.enabled=!t.enabled;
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
    if(ended || !room)return next.stop();
    next.onended=()=>share(null);
    await share(next);
  }catch{$('status').textContent='Chưa chia sẻ được màn hình.'}
};
$('lockRoom').onclick=()=>send('lock',{value:!room.locked});
$('consent').onchange=e=>{
  if(!e.target.checked && room?.localTake)$('localTake').checked=false;
  send('consent',{value:e.target.checked,localTake:$('localTake').checked});
};
$('record').onclick=async()=>{
  if(room.recording){send('record',{value:false});return}
  try{
    if($('localTake').checked){send('record',{value:true,localTake:true});return}
    // Only the recording mix uses this context. Live playback stays on the media elements.
    audio??=new AudioContext({latencyHint:"playback"});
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
