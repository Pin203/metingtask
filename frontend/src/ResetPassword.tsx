import {useState} from 'react';
export function ResetPassword(){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function submit(form:HTMLFormElement,action:string){
    const data=Object.fromEntries(new FormData(form));
    setBusy(true);
    try{
      const result=await fetch('/account/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(!result.ok)throw Error();
      form.reset();
      setMessage(action==='forgot'?'Nếu email đã xác minh, hãy kiểm tra hộp thư. Mã hết hạn sau 15 phút.':'Đã đổi mật khẩu và đăng xuất mọi thiết bị. Hãy đăng nhập lại.');
    }catch{setMessage('Kiểm tra mã và mật khẩu hoặc thử lại sau một phút.')}
    finally{setBusy(false)}
  }
  return <details id="recovery">
    <summary>Quên mật khẩu</summary>
    <form onSubmit={e=>{e.preventDefault();submit(e.currentTarget,'forgot')}}>
      <label>Email đã xác minh<input required type="email" name="email" maxLength={254}/></label>
      <button disabled={busy}>Xin mã đặt lại</button>
    </form>
    <form onSubmit={e=>{e.preventDefault();submit(e.currentTarget,'reset')}}>
      <label>Mã đặt lại<input name="code" required autoComplete="one-time-code" pattern="[a-f0-9]{48}"/></label>
      <label>Mật khẩu mới<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
      <button disabled={busy}>Đổi mật khẩu</button>
    </form>
    <p role="status">{message}</p>
  </details>;
}
