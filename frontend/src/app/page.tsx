'use client';
import {useEffect, useRef, useState} from 'react';
import {setupTasks} from '../tasks';
import {TaskCards, type Review} from '../TaskCards';
import './tasks.css';

export default function TasksPage(){
  const [review,setReview]=useState<Review>({cards:[],members:[],names:[]});
  const started = useRef(false);
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    setupTasks(setReview);
    document.getElementById('workspace')!.inert=false;
    document.body.dataset.tasks='ready';
  },[]);
  return <div id="workspace" inert>

<header><b>metingtask</b><button id="demo">Dùng biên bản mẫu</button></header>
<h1>Họp xong, rõ việc.</h1>
<small>Ghi lại cuộc họp · Đối chiếu câu gốc · Chốt việc theo người</small>
<p id="msg" role="status">Dán nội dung hoặc thu âm để bắt đầu. Tải dữ liệu cần giữ trước khi đóng trang.</p>
<main><section><a href="/room" style={{color:'inherit'}}>↗ Vào phòng họp video</a><h2>01　Cuộc họp</h2>
<label>Tên cuộc họp<input id="title" defaultValue="Họp nhóm" /></label>
<label>Người tham gia, cách nhau bằng dấu phẩy<input id="names" placeholder="Lan, Minh, An" /></label>
<label><input type="checkbox" id="consent" /> Mọi người đã đồng ý thu âm.</label>
<label><input type="checkbox" id="speech" /> Chép lời trực tiếp bằng tiếng Việt. Trình duyệt có thể gửi âm thanh đến dịch vụ nhận dạng bên ngoài.</label>
<nav><button className="primary" id="start">● Thu âm</button><button id="stop" disabled>Dừng</button><strong id="clock">00:00</strong></nav>
<audio id="player" controls hidden></audio><a id="save" hidden>Tải bản ghi</a>
<label>Biên bản có thể chỉnh sửa<textarea id="source" rows={8} placeholder="Lan sẽ gửi báo cáo trước thứ Sáu."></textarea></label>
<nav><button id="ai" className="primary">Phân tích AI</button><button id="rules">Tách theo mẫu</button></nav>
<p><small>AI gửi biên bản và tên đến Ollama trên máy này. Tách theo mẫu không cần mạng. Nếu không bật chép lời, hãy nhập biên bản trước khi phân tích.</small></p>
<details><summary>Kiểm tra thiết bị</summary><p><button id="test">Thử micro ảo · 2 giây</button></p><p id="testResult">Dùng luồng im lặng để thử bộ ghi, không mở micro thật.</p><button id="unit">Kiểm tra logic</button><p id="checks"></p></details>
</section><section><h2>02　Công việc <span id="count">{review.cards.filter(c=>c.row.ok).length}/{review.cards.length} đã duyệt</span></h2>
<nav><button id="add">+ Thêm việc</button><button id="export">Xuất CSV</button><button id="json">Lưu JSON</button></nav>
<p><small>Đề xuất cần bạn duyệt. Không tự gửi hay giao việc cho người khác.</small></p>
<div id="list"><TaskCards {...review}/></div></section></main><section id="bridge" style={{margin:'18px 0'}}><h2>03　Chuyển việc sang Kanban</h2>
<p id="mode">Chế độ thử · Dữ liệu mẫu trong bộ nhớ</p>
<details id="connection"><summary>Kết nối API khi được phép</summary>
<p>Chỉ dùng máy chủ bạn quản lý. Đăng nhập ở ứng dụng quản lý việc trước. Mã truy cập chỉ giữ trong bộ nhớ tab. Không lưu vào JSON hoặc gửi đến AI.</p>
<label>Địa chỉ API<input id="host" placeholder="https://ten-mien-cua-ban/api" /></label>
<label>Access token<input id="access" type="password" autoComplete="off" /></label>
<nav><button id="connect">Kết nối để đọc bảng</button><button id="offline">Ngắt kết nối</button></nav></details>
<label>Không gian / Dự án / Bảng<select id="board"></select></label>
<label>Cột đích<select id="column"></select></label>
<p>Chọn tài khoản nhận việc và ngày cụ thể ở từng thẻ trước khi duyệt. Chỉ gửi tên việc, mã liên quan, vị trí và hạn. Không gửi biên bản.</p>
<button className="primary" id="send">Mô phỏng đồng bộ</button><p id="result" role="status"></p></section>
  </div>;
}
