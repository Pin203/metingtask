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
