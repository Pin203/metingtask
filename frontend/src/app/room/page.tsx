'use client';
import {useEffect, useRef, useState} from 'react';
import Lobby from '../../Lobby';
import '../../../room.css';

function Entrance(){
  const [meeting,setMeeting]=useState<ReturnType<typeof import('../../meeting').setupMeeting>>();
  const started=useRef(false);
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    import('../../meeting').then(({setupMeeting})=>setMeeting(setupMeeting()))
      .catch(()=>{document.getElementById('status')!.textContent='Không tải được phòng họp. Hãy tải lại trang.'});
  },[]);
  return meeting ? <Lobby meeting={meeting}/> : <p>Đang mở phòng…</p>;
}

export default function RoomPage(){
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
<section id="lobby"><Entrance /></section>
<div id="retry" hidden><button id="cancelRetry">Hủy kết nối lại</button></div>
<div id="meeting" hidden>
<label><input type="checkbox" id="autoRetry" /> Tự vào lại khi đứt kết nối phòng. Mic và camera sẽ tắt, ghi âm cần đồng ý lại và quyền chủ phòng có thể thay đổi.</label>
<nav><button id="copy">Sao chép liên kết</button><span id="size"></span><span id="indicator" role="status"></span></nav>
<div className="layout"><div>
<label><input id="focusVideo" type="checkbox" /> Ưu tiên âm thanh · Xem từng camera, vẫn nghe cả phòng</label>
<small id="cameraMode" role="status"></small>
<nav><button id="prev">← Trước</button><span id="page"></span><button id="next">Sau →</button><button id="sound">Bật tiếng phòng</button></nav><div id="tiles"></div>
<nav className="tools"><button id="mic"></button><button id="cam"></button><button id="screen">Chia sẻ màn hình</button><button id="hand" aria-pressed="false">Giơ tay</button><button id="leave" className="red">Rời phòng</button></nav>
<section><strong>Ghi âm cuộc họp</strong>
<p>Khi tất cả đồng ý, chủ phòng có thể lưu tiếng cả nhóm và khách có thể tự lưu micro của mình. Rút đồng ý sẽ dừng ghi. Không thu hình.</p>
<label><input id="consent" type="checkbox" /> Tôi đồng ý cho ghi âm nhóm, thu riêng từng micro và phiên âm cục bộ. Chủ phòng có thể lưu bản nhóm trên thiết bị riêng.</label>
<label id="groupOption" hidden><input type="checkbox" id="persistGroup" /> Lưu từng đoạn bản nhóm để khôi phục khi tải lại. Chỉ bật trên máy riêng vì người dùng chung trình duyệt có liên kết phòng có thể tải bản này.</label>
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
