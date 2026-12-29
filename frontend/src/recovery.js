// Each recording is an ordered stream. Only the first chunk has the container header.
const day=86400000;
function openStore(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('meeting-mic',1);
    request.onupgradeneeded=()=>{
      const store=request.result.createObjectStore('parts',{keyPath:['id','seq']});
      store.createIndex('room','room');
      store.createIndex('expires','expires');
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
async function transaction(db,action){
  const connection=await db;
  return new Promise((resolve,reject)=>{
    const tx=connection.transaction('parts','readwrite');
    let cause;
    tx.onerror=e=>{cause=e.target.error};
    tx.onabort=()=>reject(cause||tx.error);
    const result=action(tx.objectStore('parts'),error=>{cause=error;tx.abort()});
    tx.oncomplete=()=>resolve(result?.result);
  });
}

export function recovery(key){
  const $=id=>document.getElementById(id);
  const status=$('saveStatus'), list=$('savedAudio');
  const unavailable=()=>{status.textContent='Không truy cập được bộ nhớ. Hãy tải bản ghi trước khi đóng trang.'};
  let db,scope;
  const connect=()=>{
    if(!crypto.subtle)throw Error("Secure context required");
    if(!db){
      db=openStore();
      scope=crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
        .then(buffer=>Array.from(new Uint8Array(buffer)).join('-'));
    }
    return Promise.all([db,scope]).then(([,room])=>room);
  };
  const urls=new Set();
  function clear(){
    for(const url of urls)URL.revokeObjectURL(url);
    urls.clear();
    list.replaceChildren();
  }
  window.addEventListener('pagehide',clear);
  $('recover').onclick=async()=>{
    clear();
    $('recover').disabled=true;
    try{
      const room=await connect();
      await transaction(db,store=>{
        const cursor=store.index('expires').openKeyCursor(IDBKeyRange.upperBound(Date.now()));
        cursor.onsuccess=()=>{
          const item=cursor.result;
          if(item){store.delete(item.primaryKey);item.continue()}
        };
      });
      const rows=await transaction(db,store=>store.index('room').getAll(room));
      if(!rows.length)list.textContent='Chưa có đoạn nào được lưu cho phòng này.';
      const groups=new Map();
      for(const row of rows){
        if(!groups.has(row.id))groups.set(row.id,[]);
        groups.get(row.id).push(row);
      }
      for(const [id,parts] of groups){
        const {file,type,expires}=parts[0];
        const box=document.createElement('section'), link=document.createElement('a');
        const remove=document.createElement('button');
        box.textContent=(file.includes('_group_')?'Bản nhóm · ':'Micro · ')+new Date(expires-day).toLocaleString('vi-VN')+' · '+parts.length+' đoạn · ';
        const blob=new Blob(parts.map(p=>p.data),{type});
        link.href=URL.createObjectURL(blob);
        urls.add(link.href);
        link.download=file+(type.includes('mp4')?'.m4a':type.includes('ogg')?'.ogg':'.webm');
        link.textContent='Tải phần đã lưu';
        remove.textContent='Xóa khỏi máy';
        remove.onclick=async()=>{
          if(!confirm('Xóa các đoạn âm thanh đã lưu của lần ghi này?'))return;
          try{
            await transaction(db,s=>s.delete(IDBKeyRange.bound([id,0],[id,Infinity])));
            URL.revokeObjectURL(link.href);
            urls.delete(link.href);
            box.remove();
          }catch{unavailable()}
        };
        box.append(link,remove);
        list.append(box);
      }
    }catch{unavailable()}
    finally{$('recover').disabled=false}
  };
  return function writer(mark,group=false){
    if(!$(group?'persistGroup':'persistMic').checked)return ()=>{};
    const id=crypto.randomUUID(), expires=Date.now()+day;
    let seq=0, failed=false;
    let queue=Promise.resolve();
    return data=>{
      if(failed)return;
      const index=seq++, timing=mark();
      queue=queue.then(async()=>{
        if(failed)return;
        const room=await connect();
        const file=timing.file+(timing.synced?'':'_unsynced');
        // Another tab can delete a live recording. Never recreate it without its header.
        await transaction(db,(store,abort)=>{
          const append=()=>store.add({room,id,seq:index,expires,file,type:data.type,data});
          if(index===0)return append();
          const header=store.getKey([id,0]);
          header.onsuccess=()=>{
            if(header.result){
              try{append()}catch(error){abort(error)}
            }
            else failed=true;
          };
        });
        if(failed){
          status.textContent='Đã ngừng lưu vì bản trên máy đã bị xóa.';
          return;
        }
        status.textContent='Đã lưu '+(index+1)+' đoạn '+(group?'bản nhóm':'micro')+' trên máy.';
      }).catch(error=>{
        failed=true;
        if(error?.name==='QuotaExceededError'){
          status.textContent='Bộ nhớ trình duyệt đầy. Đã lưu '+index+' đoạn. Dừng ghi và tải bản ghi trước khi đóng trang.';
        }else unavailable();
      });
    };
  };
}
