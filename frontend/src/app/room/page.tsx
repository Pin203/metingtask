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
<details id="recovery">
<summary>Khôi phục bản ghi trên máy này</summary>
<p>Mở lại đúng liên kết phòng trong cùng trình duyệt. Đoạn cuối có thể thiếu nếu trang bị đóng đột ngột. Các đoạn quá 24 giờ được xóa khi tìm lại.</p>
<button id="recover">Tìm bản đã lưu</button>
<div id="savedAudio"></div>
</details>
<p id="saveStatus" role="status"></p>
<section id="lobby">{meeting ? <Lobby meeting={meeting}/> : <p>Đang mở phòng…</p>}</section>
<section id="waiting" hidden>Đang chờ chủ phòng duyệt. Camera và micro chưa bật.
  <button id="cancelWait">Hủy yêu cầu</button>
</section>
<div id="retry" hidden><button id="cancelRetry">Hủy kết nối lại</button></div>
<div id="meeting" hidden>
<label><input type="checkbox" id="autoRetry" /> Tự vào lại khi đứt kết nối phòng. Mic và camera sẽ tắt, ghi âm cần đồng ý lại và quyền chủ phòng có thể thay đổi.</label>
<section id="guestQueue" hidden><strong>Khách đang chờ</strong><div id="guestRequests"/></section>
<nav><button id="copy">Sao chép liên kết</button><button hidden id="rotate">Đổi liên kết</button><span id="expires"/><span id="size"></span><span id="indicator" role="status"></span></nav>
<div className="layout"><div>
<label><input id="focusVideo" type="checkbox" /> Ưu tiên âm thanh · Xem từng camera</label>
<label><input id="skipCameras" type="checkbox" /> Tiết kiệm dữ liệu · Ngừng nhận camera của người khác. Vẫn nghe và xem màn hình chia sẻ. Camera của bạn không đổi.</label>
<small id="cameraMode" role="status"></small>
<nav><button id="prev">← Trước</button><span id="page"></span><button id="next">Sau →</button><button id="sound">Bật tiếng phòng</button></nav><div id="tiles"></div>
<label id="listenChoice" hidden>Nghe <select id="listenTo" className="bg-teal-950 text-white" /></label>
<nav className="tools">
  <button id="mic" disabled={!controls.hasMic} onClick={()=>meeting?.toggle('audio')}>{controls.mic?'Tắt mic':'Bật mic'}</button>
  <button id="cam" disabled={!controls.hasCam} onClick={()=>meeting?.toggle('video')}>{controls.cam?'Tắt hình':'Bật hình'}</button>
  <button id="screen" onClick={()=>meeting?.screen()}>{controls.sharing?'Dừng chia sẻ':'Chia sẻ màn hình'}</button>
  <button id="hand" aria-pressed={controls.hand} onClick={()=>meeting?.hand(!controls.hand)}>{controls.hand?'Hạ tay':'Giơ tay'}</button>
  <button id="leave" className="red" onClick={()=>meeting?.dispose()}>Rời phòng</button>
</nav>
<section><strong>Ghi âm cuộc họp</strong>
<p>Khi tất cả đồng ý, chủ phòng có thể lưu tiếng cả nhóm và khách có thể tự lưu micro của mình. Rút đồng ý sẽ dừng ghi. Không thu hình.</p>
<label><input id="consent" type="checkbox" /> Tôi đồng ý cho ghi âm nhóm, thu riêng từng micro và phiên âm cục bộ. Chủ phòng có thể lưu bản nhóm trên thiết bị riêng.</label>
<label id="groupOption" hidden><input type="checkbox" id="persistGroup" /> Lưu từng đoạn bản nhóm để khôi phục khi tải lại. Chỉ bật trên máy riêng vì người dùng chung trình duyệt có liên kết phòng có thể tải bản này.</label>
<nav>
  <button id="lockRoom" hidden>Khóa phòng</button>
  <span id="lockState" role="status"></span>
</nav>
<nav><label id="splitOption" hidden><input type="checkbox" id="split" /> Thu riêng từng micro (tốn thêm bộ nhớ)</label><button id="record" hidden>Ghi âm nhóm</button><span id="approval"></span></nav>
<div id="backupOption" hidden><label><input type="checkbox" id="backup" /> Giữ bản dự phòng micro của tôi trên máy này khi cả phòng đang ghi. Tải xuống trước khi đóng trang.</label>
<label><input type="checkbox" id="persistMic" disabled /> Lưu từng đoạn để khôi phục sau khi tải lại. Người dùng chung trình duyệt có liên kết phòng có thể tải bản này. Chỉ bật trên máy riêng.</label></div>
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
