import {useState} from 'react';
export function VerifyEmail(){
  const [code,setCode]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function verify(send:boolean){
    setBusy(true);
    try{
      const res=await fetch('/account/verify',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(send?{}:{code:code.trim()})});
      if(!res.ok)throw Error();
      setCode('');
      setMessage(send?'Kiểm tra email. Mã có hiệu lực 15 phút, có thể xin lại sau một phút.':'Đã xác minh email.');
    }catch{setMessage('Kiểm tra mã, thời hạn và cấu hình gửi thư.')}
    finally{setBusy(false)}
  }
  return <details id="verification">
    <summary>Xác minh email</summary>
    <button disabled={busy} onClick={()=>verify(true)}>Gửi mã xác minh</button>
    <label>Mã xác minh<input autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)} /></label>
    <button disabled={busy || !code.trim()} onClick={()=>verify(false)}>Xác nhận mã</button>
    <p role="status">{message}</p>
  </details>;
}
