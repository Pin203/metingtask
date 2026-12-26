# Bàn giao MetingTask

Đọc [AGENTS.md](../AGENTS.md) rồi đối chiếu Git và PR. Ưu tiên trạng thái thực tế nếu tài liệu đã cũ.

## Điểm tiếp tục

- Mốc ứng dụng là `91355ef` trên `feat/next-frontend`, [PR #12](https://github.com/Pin203/metingtask/pull/12) hướng tới main. #1–#11 đã đóng, thay đổi đã nằm trong lịch sử #12. Không mở lại các PR cũ.
- Nhánh `docs/agent-workflow` dựa trên #12, bổ sung quy tắc, tài liệu và năm hướng dẫn theo vai trò. Khi tài liệu chưa vào main, chọn nhánh này để đọc. Kiểm tra nhánh đích của PR trước khi bắt đầu việc mới.
- Next.js xuất trang tĩnh ở / và /room. NestJS phục vụ cả liên kết /room.html cũ và WebSocket /signal. Xem [kiến trúc](ARCHITECTURE.md) khi cần. Trạng thái phòng ở RAM.
- Mã điều khiển ở `frontend/src/meeting.js` và `frontend/src/tasks.js` vẫn cập nhật DOM trực tiếp. Không coi chuyển sang TypeScript là đã xong.

## Bằng chứng và giới hạn

Các lượt trước đã chạy build, kiểm thử Node, Chromium với hai người giả lập và tải ba bản thu. Bài thử từng đọc biên bản quá sớm. Nay trang chờ nhận dữ liệu rồi mới mở thao tác. Giữ kiểm tra này khi đổi giao diện. [Chi tiết kiểm thử](TESTING.md).

Whisper có thể sai động từ hoặc nhầm tên. Giữ bước duyệt thủ công. Chưa thử lại tải 50 người trên bản Next.js. Chưa kiểm chứng đồng bộ với API thật. Không gửi dữ liệu ra ngoài để kiểm tra.

## Việc tiếp theo

Ưu tiên tách quy tắc nhận diện người nhận việc khỏi `frontend/src/tasks.js` thành hàm TypeScript có kiểm thử. Giữ câu gốc, tách đúng hai hạn và không tự giao khi tên mơ hồ. Xem [lộ trình](ROADMAP.md). Đây là đề xuất, yêu cầu hiện tại của người dùng được ưu tiên.

## Cách cập nhật

Thay thế nội dung đã lỗi thời. Ghi mốc mã, nhánh và PR, tệp đổi, lý do, cách đã thử, lệnh và kết quả, điều còn vướng và bước kế tiếp. Không sao chép log thô hoặc thông tin cuộc họp.

Lượt tài liệu trên nhánh `docs/agent-workflow` đã kiểm tra thứ tự 12 quy tắc, phần đầu YAML của 5 kỹ năng, 20 liên kết nội bộ, 4 lệnh npm và lỗi khoảng trắng. Không chạy lại ứng dụng vì chỉ sửa Markdown.
