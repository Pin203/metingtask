# Bàn giao MetingTask

Đọc [AGENTS.md](../AGENTS.md) rồi đối chiếu Git và PR. Ưu tiên trạng thái thực tế nếu tài liệu đã cũ.

## Điểm tiếp tục

- #12 đã vào main tại `fa83c9c`. #13 đã vào `feat/next-frontend`. Nhánh tài liệu `docs/agent-workflow` ở `3344382`.
- [PR #14](https://github.com/Pin203/metingtask/pull/14) từ `feat/assignee-parser` vào `docs/agent-workflow`, mã `d1ef3ee`. Mục 1 tách quy tắc từ `frontend/src/tasks.js` sang `frontend/src/assignees.ts`. Tên ngắn khớp đầu tiên từng che mất người khác cùng tên. Nay cần chọn khi có nhiều ứng viên.
- Next.js xuất trang tĩnh ở / và /room. NestJS phục vụ cả liên kết /room.html cũ và WebSocket /signal. Xem [kiến trúc](ARCHITECTURE.md) khi cần. Trạng thái phòng ở RAM.
- Mã điều khiển ở `frontend/src/meeting.js` và `frontend/src/tasks.js` vẫn cập nhật DOM trực tiếp. Không coi chuyển sang TypeScript là đã xong.


## fix/ai-validation từ main 8c16a89

#14 và #15 đã vào main. frontend/src/tasks.js yêu cầu cụm hành động nguyên văn, giữ trống người và hạn khi không đối chiếu được bằng bộ tách theo mẫu. Đổi lại một số cách diễn giải đúng cũng bị loại. Đây là kiểm tra văn bản, chưa xác minh được ý nghĩa hay mọi lần đổi ý. Luôn duyệt thủ công.

Chạy npm run test:assignees đạt với Chromium và phản hồi Ollama giả lập trong tests/assignees.js. Câu đúng kèm việc bịa bị lọc, giữ danh sách cũ nếu mọi đề xuất đều bị loại. Tiếp theo đo với mô hình thật và dữ liệu tổng hợp.

## Bằng chứng và giới hạn

Ở #14, Node 22.24.0, `npm test` đạt 6/6 gồm 3 ca mới trong `tests/assignees.test.mjs` (đã thêm vào package.json). `npm run test:assignees` build thành công và Chromium đạt trên / với `tests/assignees.js`. Đã kiểm tra hai hạn, câu gốc, gợi ý tên và chọn Mai Lan không tự duyệt. Giữ ca đảo thứ tự danh sách để phát hiện lỗi chọn tên đầu tiên. Không chạy lại cuộc gọi hay mô hình AI vì chỉ sửa quy tắc phân công.

Các lượt trước đã chạy build, kiểm thử Node, Chromium với hai người giả lập và tải ba bản thu. Bài thử từng đọc biên bản quá sớm. Nay trang chờ nhận dữ liệu rồi mới mở thao tác. Giữ kiểm tra này khi đổi giao diện. [Chi tiết kiểm thử](TESTING.md).

Whisper có thể sai động từ hoặc nhầm tên. Giữ bước duyệt thủ công. Chưa thử lại tải 50 người trên bản Next.js. Chưa kiểm chứng đồng bộ với API thật. Không gửi dữ liệu ra ngoài để kiểm tra.

## Việc tiếp theo

Sau khi đối chiếu #14, làm mục 2 trong [lộ trình](ROADMAP.md) trên PR riêng. Chuyển thẻ việc sang React, bỏ dấu duyệt khi đổi người hoặc hạn và chỉ xuất CSV các việc đã duyệt.

## Cách cập nhật

Thay thế nội dung đã lỗi thời. Ghi mốc mã, nhánh và PR, tệp đổi, lý do, cách đã thử, lệnh và kết quả, điều còn vướng và bước kế tiếp. Không sao chép log thô hoặc thông tin cuộc họp.

## fix/task-extraction từ main 8c16a89

#14 và #15 đã vào main. Trong frontend/src/assignees.ts, tách nhãn người nói khỏi nội dung phân tích nhưng giữ trích dẫn. Bỏ câu hỏi có dấu hỏi và một số mẫu phủ định. Chỉ bỏ việc bị hủy khi khớp duy nhất nội dung trong bản nháp. Đây là quy tắc theo mẫu, chưa hiểu mọi cách đổi ý. Không xóa thẻ trên máy chủ.
Ba ca mới trong tests/assignees.test.mjs từng thất bại trước sửa. Sau sửa npm test đạt 10/10, npm run test:assignees đạt trên Chromium. Chưa chạy mô hình thật. Tiếp theo kiểm tra bằng chứng cho đề xuất AI, đặc biệt khi câu trích dẫn đúng nhưng hành động sai.
