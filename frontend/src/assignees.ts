const foldName=(s: string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d');
type Subject = { person: string; prefix: string; heard?: string; options?: string[] };

function subject(quote: string, people: readonly string[]): Subject {
 const spoken=quote.match(/^([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+){0,3}?)\s+(?=(?:sẽ|phụ trách|cần|nhớ)\s)/iu)?.[1];
 const exact=people.filter(p=>quote.toLowerCase().startsWith(p.toLowerCase()+' '))
  .sort((a,b)=>b.length-a.length)[0];
 // Prefer a complete spoken name over a shorter matching prefix.
 const candidate=spoken ?? exact;
 if(candidate && candidate.toLowerCase()!=='mình'){
  const key=foldName(candidate);
  const matches=people.filter(p=>foldName(p)===key || foldName(p).endsWith(' '+key));
  if(matches.length>1)return {person:'',prefix:candidate,heard:candidate,options:matches};
  if(exact && exact.toLowerCase()===candidate.toLowerCase())return {person:exact,prefix:candidate};
 }
 if(!spoken || /^(?:không|đừng|hủy|sẽ|cần|nhớ|phụ trách|gửi|làm|kiểm tra)(?:\s|$)/iu.test(spoken))return {person:'',prefix:''};
 const key=foldName(spoken);
 const options=people.filter(p=>{
  const name=foldName(p);
  return name===key || name.endsWith(' '+key) ||
   (key.length>=3 && name.length===key.length && [...key].filter((c,i)=>name[i]!==c).length===1);
 });
 return {person:'',prefix:spoken,heard:spoken,options};
}
export function extract(source: string, people: readonly string[]){
 const rows: (Omit<Subject,'prefix'> & {task:string; due:string; quote:string})[]=[];
 const verbs='sẽ|phụ trách|cần|nhớ|làm|gửi|soạn|kiểm tra|chuẩn bị|hoàn thành|cập nhật|rà soát|chốt|sửa';
 const boundary=new RegExp(String.raw`,\s*(?=(?:[\p{L}\p{M}]+\s+){1,4}(?:${verbs})\s)`,'iu');
 const startsTask=new RegExp(String.raw`^(?:${verbs})\s`,'iu');
 const containsTask=new RegExp(String.raw`(?:^|\s)(?:${verbs})\s`,'iu');
 for(const sentence of source.matchAll(/([^\n;.!?]+)([.!?]*)/gu)){
  if(sentence[2].includes('?'))continue;
  for(const quote of sentence[1].split(boundary).map(q=>q.trim()).filter(Boolean)){
   const body=quote.replace(/^([^:]{1,48}):\s+/u,(label,name:string)=>
    containsTask.test(name) ? label : '');
   const cancel=body.match(/^hủy việc\s+(.+)$/iu);
   if(cancel){
    const matches=rows.filter(row=>row.task.toLowerCase()===cancel[1].toLowerCase());
    if(matches.length===1)rows.splice(rows.indexOf(matches[0]),1);
    continue;
   }
   if(/(?:không cần|hủy việc|đã xong|đừng|không giao|được không$)/iu.test(body))continue;
   const {person,prefix,heard,options}=subject(body,people);
   let task=body.slice(prefix.length).trim();
   if(!startsTask.test(task))continue;
   const match=task.match(/\s+(trước |vào |hạn |chậm nhất |ngày mai|hôm nay|thứ [^\s]+)(.*)$/iu);
   const due=match?match[0].trim():'';
   if(match)task=task.slice(0,match.index);
   task=task.replace(/^(sẽ|phụ trách|cần|nhớ)\s+/iu,'').trim();
   if(/^(?:không|chưa|chẳng)\s/iu.test(task))continue;
   if(task)rows.push({person,task,due,quote,heard,options})
  }
 }
 return rows
}
