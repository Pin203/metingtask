import {ResetPassword} from './ResetPassword';
import {VerifyEmail} from './VerifyEmail';
import {Notes} from './Notes';
import {useEffect,useState,type FormEvent} from 'react';

export function Account(){
  const [email,setEmail]=useState<string|null>();
  const [register,setRegister]=useState(false);
  const [google,setGoogle]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/account/me',{signal:controller.signal,cache:'no-store'})
      .then(async r=>{if(r.ok){
        const info=await r.json();
        setEmail(info.email);
        setGoogle(Boolean(info.google));
        if(new URLSearchParams(location.search).get('login')==='failed'){
          setMessage('Google chưa đăng nhập được. Nếu đã có tài khoản, dùng cách đăng nhập ban đầu.');
          setRegister(false);
        }
      }})
      .catch(()=>{});
    return ()=>controller.abort();
  },[]);
  if(email===undefined)return null;
  async function signInGoogle(){
    setBusy(true);
    try{
      const response=await fetch('/account/google/start',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if(!response.ok)throw Error();
      const {url}=await response.json();
      if(new URL(url).origin!=='https://accounts.google.com')throw Error();
      location.assign(url);
    }catch{setBusy(false);setMessage('Chưa mở được Google.')}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const fields=new FormData(form);
    setBusy(true);
    setMessage('');
    try{
      const response=await fetch(email?'/account/logout':'/account/session',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(email?{}:{email:fields.get('email'),password:fields.get('password'),register})
      });
      if(!response.ok){
        setMessage(response.status===429?'Thử lại sau một phút.':'Không thành công. Kiểm tra thông tin và thử lại.');
        return;
      }
      form.reset();
      setEmail(email?null:(await response.json()).email);
      setRegister(false);
    }catch{setMessage('Chưa kết nối được máy chủ.')}
    finally{setBusy(false)}
  }
  return <details id="account" open={message.includes('Google chưa') || undefined}>
    <summary>{email || 'Tài khoản thử nghiệm · Có thể tiếp tục với tư cách khách'}</summary>
    <form onSubmit={submit}>
      {!email && <>
        <p>Chỉ dùng dữ liệu mẫu. Phiên thử có hiệu lực 12 giờ.</p>
        <label>Email<input name="email" type="email" required maxLength={254} autoComplete="username"/></label>
        <label>Mật khẩu (12–128 ký tự)<input name="password" type="password" required minLength={12}
          maxLength={128} autoComplete={register?'new-password':'current-password'}/></label>
        <label><input type="checkbox" checked={register} onChange={e=>setRegister(e.target.checked)}/> Tạo tài khoản thử</label>
      </>}
      <button disabled={busy}>{email?'Đăng xuất':register?'Đăng ký':'Đăng nhập'}</button>
      <p role="status">{message}</p>
    </form>
    {!email && google && <button disabled={busy} onClick={signInGoogle}>Đăng nhập bằng Google</button>}
    {!email && <ResetPassword/>}
    {email && <VerifyEmail key={email}/>}
    {email && <Notes key={email} email={email}/>}
  </details>;
}
