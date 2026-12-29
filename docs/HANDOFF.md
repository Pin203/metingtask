# Bàn giao MetingTask

Đọc [AGENTS.md](../AGENTS.md) rồi đối chiếu Git và PR. Ưu tiên trạng thái thực tế nếu tài liệu đã cũ.

## feat/meeting-lock từ main 8c16a89

Khóa phòng ở backend/src/hub.ts và /room. Chỉ chủ phòng được đổi khóa, khóa tồn tại khi chuyển chủ và chặn người vào sau trên /signal. Không thu hồi vé LiveKit cũ. npm test 6/6 gồm kiểm tra khách, chuyển chủ và cách ly. npm run build và node tests/browser.js đạt với hai phiên Chromium. Tiếp theo kiểm tra phòng chờ và quyền mời.

## refactor/meeting-hooks trên #20

Hook useMeeting quản lý vòng đời và các nút mic, camera, chia sẻ, giơ tay, rời phòng. Giữ ghi âm và khóa phòng trong meeting.js. Lần đầu mất handler khóa khi chuyển nút, kiểm thử bắt được và đã khôi phục. npm test 6/6, npm run build và node tests/browser.js đạt cả hai URL, khóa phòng, đổi mic/camera, giơ tay, ghi và chuyển chủ. Chưa thử chia sẻ màn hình thật.

## feat/waiting-room từ refactor/meeting-hooks

Dựa trên #22. Chủ phòng tùy chọn bật khi tạo phòng. Giới hạn 20 khách chờ. Chỉ cấp quyền LiveKit khi được duyệt. Kiểm tra hủy, từ chối, chuyển chủ và khóa phòng. Tên khách vẫn là tự khai. npm test đạt 6/6, npm run build và node tests/browser.js đạt với thiết bị giả trên 2 Chromium. Chưa thử trên điện thoại thật.

## feat/invite-expiry từ feat/waiting-room

Dựa trên #30. Mã do máy chủ cấp, không tự tạo lại phòng từ liên kết hết hạn. Khách đang họp không bị đẩy ra khi đổi mã. Chỉ giữ trạng thái trong RAM, khởi động lại làm mất phòng. npm test đạt 6/6, npm run build và node tests/browser.js đạt với thiết bị giả trên 2 Chromium. Chưa thử trên điện thoại thật.

## feat/room-passcode từ feat/invite-expiry
Nhập sai trước đây làm đóng sảnh. Sau sửa, thử lại giữ tên, chưa yêu cầu thiết bị. node tests/browser.js đạt trên bản tạm gồm #16–#32 với khách Chromium kích thước 390×844. Chưa kiểm chứng điện thoại thật.

Dựa trên #31. Mã 96 bit tùy chọn, gửi riêng với liên kết và kiểm tra trước phòng chờ. Backend chỉ giữ bản băm. Giới hạn chung cả phòng, nếu bị chặn nhầm chủ phòng có thể đổi liên kết. npm test đạt 6/6, npm run build và node tests/browser.js đạt với thiết bị giả trên 2 Chromium. Chưa thử trên điện thoại thật.

## Điểm tiếp tục

- #12 đã vào main tại `fa83c9c`. #13 đã vào `feat/next-frontend`. Nhánh tài liệu `docs/agent-workflow` ở `3344382`.
- [PR #14](https://github.com/Pin203/metingtask/pull/14) từ `feat/assignee-parser` vào `docs/agent-workflow`, mã `d1ef3ee`. Mục 1 tách quy tắc từ `frontend/src/tasks.js` sang `frontend/src/assignees.ts`. Tên ngắn khớp đầu tiên từng che mất người khác cùng tên. Nay cần chọn khi có nhiều ứng viên.
- Next.js xuất trang tĩnh ở / và /room. NestJS phục vụ cả liên kết /room.html cũ và WebSocket /signal. Xem [kiến trúc](ARCHITECTURE.md) khi cần. Trạng thái phòng ở RAM.
- Mã điều khiển ở `frontend/src/meeting.js` và `frontend/src/tasks.js` vẫn cập nhật DOM trực tiếp. Không coi chuyển sang TypeScript là đã xong.

## Bằng chứng và giới hạn

Ở #14, Node 22.24.0, `npm test` đạt 6/6 gồm 3 ca mới trong `tests/assignees.test.mjs` (đã thêm vào package.json). `npm run test:assignees` build thành công và Chromium đạt trên / với `tests/assignees.js`. Đã kiểm tra hai hạn, câu gốc, gợi ý tên và chọn Mai Lan không tự duyệt. Giữ ca đảo thứ tự danh sách để phát hiện lỗi chọn tên đầu tiên. Không chạy lại cuộc gọi hay mô hình AI vì chỉ sửa quy tắc phân công.

Các lượt trước đã chạy build, kiểm thử Node, Chromium với hai người giả lập và tải ba bản thu. Bài thử từng đọc biên bản quá sớm. Nay trang chờ nhận dữ liệu rồi mới mở thao tác. Giữ kiểm tra này khi đổi giao diện. [Chi tiết kiểm thử](TESTING.md).

Whisper có thể sai động từ hoặc nhầm tên. Giữ bước duyệt thủ công. Chưa thử lại tải 50 người trên bản Next.js. Chưa kiểm chứng đồng bộ với API thật. Không gửi dữ liệu ra ngoài để kiểm tra.

## Việc tiếp theo

Sau khi đối chiếu #14, làm mục 2 trong [lộ trình](ROADMAP.md) trên PR riêng. Chuyển thẻ việc sang React, bỏ dấu duyệt khi đổi người hoặc hạn và chỉ xuất CSV các việc đã duyệt.

## Cách cập nhật

Thay thế nội dung đã lỗi thời. Ghi mốc mã, nhánh và PR, tệp đổi, lý do, cách đã thử, lệnh và kết quả, điều còn vướng và bước kế tiếp. Không sao chép log thô hoặc thông tin cuộc họp.
