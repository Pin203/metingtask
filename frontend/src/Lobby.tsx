import React, { useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import './lobby.css';

type JoinOptions = { name: string; audio: boolean; video: boolean };
declare global {
  interface Window {
    meeting: { invited: boolean; join(options: JoinOptions): Promise<void> };
  }
}

function Lobby() {
  const [name, setName] = useState('');
  const [audio, setAudio] = useState(true);
  const [video, setVideo] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invited = window.meeting.invited;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setError('');
    setBusy(true);
    try {
      await window.meeting.join({name: name.trim(), audio, video});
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
      <div className="text-sm text-teal-100" aria-live="polite">
        {audio || video ? 'Thiết bị đã chọn chỉ bật khi bạn vào phòng.' : 'Bạn sẽ chỉ nghe và xem.'}
      </div>
      <button className="green" id="enter" disabled={busy || !name.trim()}>
        {busy ? 'Đang kết nối…' : invited ? 'Tham gia' : 'Tạo phòng'}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  </>;
}

createRoot(document.getElementById('lobby')!).render(<Lobby />);
