'use client';
import {useEffect, useState} from 'react';
import Lobby from '../../Lobby';
import '../../../room.css';

type Controls = {
  mic:boolean; cam:boolean; hasMic:boolean; hasCam:boolean; hand:boolean; sharing:boolean;
};

function useMeeting(){
  const [meeting,setMeeting]=useState<ReturnType<typeof import('../../meeting').setupMeeting>>();
  const [controls,setControls]=useState<Controls>({
    mic:false,cam:false,hasMic:false,hasCam:false,hand:false,sharing:false
  });
  useEffect(()=>{
    let disposed=false;
    let cleanup:(()=>void)|undefined;
    import('../../meeting').then(({setupMeeting})=>{
      if(disposed)return;
      const session=setupMeeting((patch:Partial<Controls>)=>{
        if(!disposed)setControls(previous=>({...previous,...patch}));
      });
      cleanup=session.dispose;
      setMeeting(session);
    }).catch(()=>{
      if(!disposed)document.getElementById('status')!.textContent='Không tải được phòng họp. Hãy tải lại trang.';
    });
    return ()=>{disposed=true; cleanup?.()};
  },[]);
  return {meeting,controls};
}

export default function RoomPage(){
  const {meeting,controls}=useMeeting();
  return <>

<header><a href="/" target="_blank" rel="noopener">◉ metingtask</a><span id="status" role="status">Chưa kết nối</span></header>
<main>
<section id="lobby">{meeting ? <Lobby meeting={meeting}/> : <p>Đang mở phòng…</p>}</section>
<section id="waiting" hidden>Đang chờ chủ phòng duyệt. Camera và micro chưa bật.
  <button id="cancelWait">Hủy yêu cầu</button>
</section>
<div id="meeting" hidden>
<section id="guestQueue" hidden><strong>Khách đang chờ</strong><div id="guestRequests"/></section>
<nav><button id="copy">Sao chép liên kết</button><button hidden id="rotate">Đổi liên kết</button><span id="expires"/><span id="size"></span><span id="indicator" role="status"></span></nav>
<div className="layout"><div>
<nav><button id="prev">← Trước</button><span id="page"></span><button id="next">Sau →</button><button id="sound">Bật tiếng phòng</button></nav><div id="tiles"></div>
<nav className="tools">
  <button id="mic" disabled={!controls.hasMic} onClick={()=>meeting?.toggle('audio')}>{controls.mic?'Tắt mic':'Bật mic'}</button>
  <button id="cam" disabled={!controls.hasCam} onClick={()=>meeting?.toggle('video')}>{controls.cam?'Tắt hình':'Bật hình'}</button>
  <button id="screen" onClick={()=>meeting?.screen()}>{controls.sharing?'Dừng chia sẻ':'Chia sẻ màn hình'}</button>
  <button id="hand" aria-pressed={controls.hand} onClick={()=>meeting?.hand(!controls.hand)}>{controls.hand?'Hạ tay':'Giơ tay'}</button>
  <button id="leave" className="red" onClick={()=>meeting?.dispose()}>Rời phòng</button>
</nav>
<section><strong>Ghi âm cuộc họp</strong>
<p>Chủ phòng có thể lưu tiếng của cả nhóm trên máy khi tất cả đồng ý. Rút đồng ý sẽ dừng ghi. Không thu hình.</p>
<label><input id="consent" type="checkbox" /> Tôi đồng ý cho ghi âm nhóm, thu riêng từng micro và phiên âm cục bộ</label>
<nav>
  <button id="lockRoom" hidden>Khóa phòng</button>
  <span id="lockState" role="status"></span>
</nav>
<nav><label id="splitOption" hidden><input type="checkbox" id="split" /> Thu riêng từng micro (tốn thêm bộ nhớ)</label><button id="record" hidden>Ghi âm nhóm</button><span id="approval"></span></nav>
</section></div>
<aside><h2>Trong phòng</h2><div id="people"></div><h2>Trò chuyện</h2>
<div id="messages" aria-live="polite"></div><form id="send"><input aria-label="Tin nhắn" id="text" maxLength={1500} placeholder="Nhắn cả nhóm…" required /><button>Gửi</button></form></aside></div>
</div>
<section id="notes" hidden>
<h2>Biên bản của bạn</h2>
<div id="downloads"></div>
<p>Nghe lại bản ghi và nhập nội dung. Tin nhắn chỉ được thêm khi bạn chọn. Không tự gửi dữ liệu đến AI.</p>
<textarea id="memo" rows={5} aria-label="Biên bản" placeholder="Lan sẽ gửi báo cáo trước thứ Sáu."></textarea>
<nav><button id="append">Thêm tin nhắn mới</button><button id="tasks" className="green">Mở trang phân việc ↗</button></nav>
<p id="noteStatus" role="status"></p>
</section></main>  </>;
}
