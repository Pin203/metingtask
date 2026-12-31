import test from 'node:test';
import assert from 'node:assert/strict';
import {extract} from '../frontend/src/assignees.ts';

test('giữ nguyên câu và hạn của từng người', () => {
  const first = 'Lan sẽ gửi  báo cáo vào thứ 2';
  const second = 'Minh cần kiểm tra trước thứ Sáu';
  const rows = extract(first + ', ' + second + '.', ['Lan', 'Minh']);
  assert.deepEqual(rows.map(({person, task, due, quote}) => [person, task, due, quote]), [
    ['Lan', 'gửi  báo cáo', 'vào thứ 2', first],
    ['Minh', 'kiểm tra', 'trước thứ Sáu', second],
  ]);
});

test('tên trùng cần xác nhận, tên đầy đủ không phụ thuộc thứ tự', () => {
  for (const people of [['Lan', 'Mai Lan', 'Mai'], ['Mai', 'Mai Lan', 'Lan']]) {
    const [short, full] = extract('Lan sẽ gửi thư. Mai Lan sẽ sửa bài.', people);
    assert.equal(short.person, '');
    assert.deepEqual(short.options.sort(), ['Lan', 'Mai Lan']);
    assert.equal(full.person, 'Mai Lan');
  }
});

test('chỉ gợi ý tên gần âm, bỏ việc đã xong và câu phủ định', () => {
  const rows = extract('mình sẽ gửi thư. Lam cần sửa bài. Lan đã xong. Lan không cần gửi thư.', ['Minh', 'Lan']);
  assert.deepEqual(rows.map(r => [r.person, r.options]), [['', ['Minh']], ['', ['Lan']]]);
});

test('giữ nhãn người nói nhưng giao cho người được nhắc', () => {
  const quote = 'Minh: Lan sẽ gửi báo cáo';
  const [row] = extract(quote, ['Lan','Minh']);
  assert.deepEqual([row.person, row.task, row.quote], ['Lan','gửi báo cáo',quote]);
});

test('hai động từ trực tiếp có hai hạn riêng', () => {
  const rows = extract('Nam làm giao diện trước thứ 5, Hùng hoàn thành API trước thứ 6.', ['Nam','Hùng']);
  assert.deepEqual(rows.map(r=>[r.person,r.task,r.due]), [
    ['Nam','làm giao diện','trước thứ 5'], ['Hùng','hoàn thành API','trước thứ 6']
  ]);
});

test('bỏ câu hỏi, phủ định và yêu cầu hủy rõ ràng', () => {
  for (const source of ['Lan sẽ không gửi báo cáo.', 'Nam sẽ làm API được không?', 'Lan sẽ gửi thư. Hủy việc gửi thư.']) {
    assert.deepEqual(extract(source, ['Lan','Nam']), [], source);
  }
  assert.equal(extract('Lan sẽ gửi thư. Nam sẽ gửi thư. Hủy việc gửi thư.', ['Lan','Nam']).length, 2);
});

test('dấu hai chấm trong nội dung không phải nhãn người nói', () => {
  const [row] = extract('Lan sẽ gửi báo cáo: doanh thu', ['Lan']);
  assert.equal(row.task, 'gửi báo cáo: doanh thu');
});
