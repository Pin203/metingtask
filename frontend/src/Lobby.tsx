import React, { useState, type FormEvent } from 'react';

import './lobby.css';

type JoinOptions = { name: string; audio: boolean; video: boolean; lite:boolean; moderated:boolean; code:string; onRetry:(message:string)=>void };
type Meeting = { invited: boolean; join(options: JoinOptions): Promise<void> };

export default function Lobby({meeting}: {meeting: Meeting}) {
  const [name, setName] = useState('');
  const [audio, setAudio] = useState(true);
  const [video, setVideo] = useState(true);
  const [lite,setLite]=useState(false);
  const [code,setCode]=useState('');
  function generateCode(){
    const data=crypto.getRandomValues(new Uint8Array(12));
    setCode(Array.from(data,n=>n.toString(16).padStart(2,'0')).join('').toUpperCase());
  }
  const [moderated,setModerated]=useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invited = meeting.invited;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setError('');
    setBusy(true);
    try {
      await meeting.join({
        name: name.trim(), audio, video, lite, moderated, code,
        onRetry(message){
          setError(message);
          setBusy(false);
        }
      });
      setCode('');
    } catch {
      setError('Không mở được thiết bị. Kiểm tra quyền hoặc bỏ chọn micro và camera.');
      setBusy(false);
    }
  }

  return <>
    <small>PHÒNG HỌP VIDEO</small>
    <h1>{invited ? 'Tham gia cuộc họp' : 'Gặp nhau, chốt việc.'}</h1>
    <p>Phòng tối đa 50 người. Chỉ gửi liên kết cho người bạn muốn mời.</p>
    <form id="join" onSubmit={submit} className="grid gap-4">
      <label>Tên hiển thị
        <input id="name" value={name} onChange={e=>setName(e.target.value)}
          disabled={busy} maxLength={48} required autoComplete="name" placeholder="Tên của bạn" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-teal-950 p-3">
          <input id="wantMic" type="checkbox" disabled={busy} checked={audio}
            onChange={e=>setAudio(e.target.checked)} /> Micro
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-teal-950 p-3">
          <input id="wantCam" type="checkbox" disabled={busy} checked={video}
            onChange={e=>setVideo(e.target.checked)} /> Camera
        </label>
      </div>
      <label>
        <input id="cameraLite" type="checkbox" disabled={busy} checked={lite}
          onChange={e=>setLite(e.target.checked)} /> Camera nhẹ · Phát hình nhỏ, tối đa 5 khung/giây và xem từng người
      </label>
      <div className="text-sm text-teal-100" aria-live="polite">
        {audio || video ? 'Thiết bị đã chọn chỉ bật khi bạn vào phòng.' : 'Bạn sẽ chỉ nghe và xem.'}
      </div>
      {!invited && <label><input type="checkbox" id="moderated" checked={moderated}
        disabled={busy} onChange={e=>setModerated(e.target.checked)}/> Phòng chờ · Duyệt khách trước khi vào</label>}
      {invited ? <label>Mật mã nếu chủ phòng yêu cầu
        <input id="roomCode" type="password" autoComplete="off" disabled={busy} value={code}
          onChange={e=>setCode(e.target.value.trim().toUpperCase())} maxLength={24} />
      </label> : <div>
        <label><input type="checkbox" id="protect" disabled={busy} checked={!!code}
          onChange={e=>e.target.checked ? generateCode() : setCode('')}/> Tạo mật mã riêng</label>
        {code && <label>Sao chép trước khi tạo phòng và gửi riêng cho khách
          <input id="createdCode" readOnly value={code} onFocus={e=>e.target.select()}/>
        </label>}
      </div>}
      <button className="green" id="enter" disabled={busy || !name.trim()}>
        {busy ? 'Đang kết nối…' : invited ? 'Tham gia' : 'Tạo phòng'}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  </>;
}
