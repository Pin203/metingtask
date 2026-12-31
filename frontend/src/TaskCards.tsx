type Task = {
  task: string; person: string; due: string; quote: string;
  heard?: string; options?: string[]; uncertain?: boolean;
  memberId?: string; date?: string; ok?: boolean;
};
type Card = {
  id: number;
  row: Task;
  patch: (change: Partial<Task>) => void;
  remove: () => void;
};
export type Review = {
  cards: Card[];
  members: {id:string; name:string; email?:string}[];
  names: string[];
};

export function TaskCards({cards, members, names}: Review) {
  if (!cards.length) return <p>Chưa có việc. Hãy thử biên bản mẫu hoặc thêm việc thủ công.</p>;
  return cards.map(({id,row,patch,remove}) => {
    const assign = (person:string) => patch({person, memberId:''});
    return <article key={id}>
      <label>Việc cần làm
        <input value={row.task} placeholder="Nhập công việc" onChange={e=>patch({task:e.target.value})}/>
      </label>
      {row.uncertain && <p>Cần đối chiếu việc, người nhận và hạn với câu gốc trước khi duyệt.</p>}
      {row.heard && !row.person && <div>
        <p>Nghe được “{row.heard}”. Xác nhận người phụ trách hoặc nhập tên bên dưới.</p>
        {row.options?.filter(n=>names.includes(n)).map(n=>
          <button key={n} onClick={()=>assign(n)}>Chọn {n}</button>)}
      </div>}
      <div>
        <label>Phụ trách
          <input value={row.person} placeholder="Chưa phân công" onChange={e=>assign(e.target.value)}/>
        </label>
        <label>Hạn chót
          <input value={row.due} placeholder="Chưa rõ" onChange={e=>patch({due:e.target.value,date:''})}/>
        </label>
      </div>
      <div>
        <label>Tài khoản nhận việc
          <select value={row.memberId || ''} onChange={e=>patch({memberId:e.target.value})}>
            <option value="">Chọn…</option>
            {members.map(m=><option key={m.id} value={m.id}>{m.name} · {m.email || m.id}</option>)}
          </select>
        </label>
        <label>Ngày đã chốt
          <input type="date" value={row.date || ''} onChange={e=>patch({date:e.target.value})}/>
        </label>
      </div>
      <small>{row.quote ? 'Trích dẫn · '+row.quote : 'Thêm thủ công'}</small>
      <nav>
        <label><input type="checkbox" checked={!!row.ok} onChange={e=>patch({ok:e.target.checked})}/> Duyệt việc này</label>
        <button onClick={remove}>Xóa</button>
      </nav>
    </article>;
  });
}
