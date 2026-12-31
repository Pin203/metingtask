import {useState} from 'react';

type Note = {id:string; title:string; created_at:string};

export function Notes({email}:{email:string}){
  const [notes,setNotes]=useState<Note[]>([]);
  const [opened,setOpened]=useState<{title:string;body:string}>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function request(action:string,data:Record<string,string>={}){
    const response=await fetch('/account/notes',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,email,...data})
    });
    if(!response.ok)throw Error();
    return response.json();
  }
  async function run(action:string,id=''){
    if(busy)return;
    const title=(document.getElementById('title') as HTMLInputElement).value.trim();
    const body=(document.getElementById('source') as HTMLTextAreaElement).value;
    if(action==='save'){
      if(!title || title.length>160 || !body.trim() || body.length>16000){
        setMessage('Cần tiêu đề tối đa 160 ký tự và biên bản tối đa 16.000 ký tự.');
        return;
      }
      if(!confirm('Lưu tiêu đề và toàn bộ biên bản vào tài khoản '+email+' cho đến khi bạn xóa?'))return;
    }
    if(action==='delete' && !confirm('Xóa vĩnh viễn bản lưu này?'))return;
    setOpened(undefined);
    setBusy(true);
    setMessage('');
    let changed=false;
    try{
      if(action==='read'){
        setOpened(await request(action,{id}));
        return;
      }
      if(action==='save'){await request(action,{title,body});changed=true}
      if(action==='delete'){await request(action,{id});changed=true}
      const list=await request('list');
      setNotes(list);
      setMessage(action==='save'?'Đã lưu biên bản.':action==='delete'?'Đã xóa bản lưu.':list.length?'':'Chưa có biên bản.');
    }catch{
      setNotes([]);
      setMessage(changed?'Đã cập nhật. Hãy tải lại lịch sử.':'Không thể xử lý. Kiểm tra phiên và tải lại lịch sử trước khi thử lại.');
    }finally{setBusy(false)}
  }
  return <section id="history">
    <h2>Biên bản riêng</h2>
    <p>Chỉ lưu nội dung văn bản khi bạn xác nhận. Hãy xin phép người tham gia trước khi lưu.</p>
    <button disabled={busy} onClick={()=>run('save')}>Lưu biên bản hiện tại</button>
    <button disabled={busy} onClick={()=>run('list')}>Tải lịch sử</button>
    <p role="status">{message}</p>
    {notes.map(n=><div key={n.id}>
      <button disabled={busy} onClick={()=>run('read',n.id)}>{n.title} · {new Date(n.created_at).toLocaleString('vi-VN')}</button>
      <button disabled={busy} onClick={()=>run('delete',n.id)}>Xóa bản lưu</button>
    </div>)}
    {opened && <article><h3>{opened.title}</h3><p style={{whiteSpace:'pre-wrap'}}>{opened.body}</p>
      <button onClick={()=>setOpened(undefined)}>Đóng bản xem</button></article>}
  </section>;
}
