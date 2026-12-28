import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extract} from '../frontend/src/assignees.ts';

// Synthetic utterances only. These measure rules, not transcription or LLM quality.
const examples = [
  ['Lan','gửi báo cáo','trước thứ 5'],
  ['Hùng','hoàn thành API','vào thứ 6'],
  ['Đức','kiểm tra thiết bị','ngày mai'],
  ['An','soạn biên bản','hôm nay'],
  ['Thảo','làm giao diện','thứ tư tuần sau'],
  ['Bình','sửa lỗi đăng nhập','hạn 15/08'],
  ['Hà My','chuẩn bị slide','chậm nhất 15 giờ'],
  ['Nam','chốt ngân sách','trước cuối tuần'],
  ['Minh','cập nhật tài liệu','vào sáng mai'],
  ['Vân Anh','rà soát hợp đồng','trước ngày 12/12'],
];
const names = examples.map(([name])=>name);
const cases=[];
for(const [i,[name,task,due]] of examples.entries()){
  const [other,next,nextDue]=examples[(i+1)%examples.length];
  const expected=[name,task,due];
  const statement=name+' sẽ '+task+' '+due;
  const add=(source,rows,people=names)=>cases.push({source,rows,people});
  add(statement,[expected]);
  add(other+': '+statement,[expected]);
  add(name+' phụ trách '+task+' '+due,[expected]);
  add(name+' '+task+' '+due+', '+other+' '+next+' '+nextDue,[expected,[other,next,nextDue]]);
  add('mình sẽ '+task+' '+due,[['',task,due]]);
  add(statement,[['',task,due]],[...names,'Lê '+name]);
  add(name+' sẽ không '+task,[]);
  add(name+' sẽ '+task+' được không?',[]);
  add(name+' đã xong việc '+task,[]);
  add(statement+'. Hủy việc '+task+'.',[]);
}
assert.equal(new Set(cases.map(c=>JSON.stringify([c.people,c.source]))).size,100);
for(const [i,{source,people,rows}] of cases.entries()){
  test('Mẫu '+(i+1)+' · '+source,()=>{
    const result=extract(source,people);
    assert.deepEqual(result.map(r=>[r.person,r.task,r.due]),rows);
    for(const r of result)assert(source.includes(r.quote));
  });
}
