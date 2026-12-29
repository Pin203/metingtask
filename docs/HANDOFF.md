# Bàn giao MetingTask

Đọc [AGENTS.md](../AGENTS.md) rồi đối chiếu Git và PR. Ưu tiên trạng thái thực tế nếu tài liệu đã cũ.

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

## feat/meeting-storage từ main 8c16a89

backend/db, package.json, lockfile và README định nghĩa lưu trữ PostgreSQL tùy chọn. npm run db:init hai lần và npm run test:db đạt trên PostgreSQL 17 riêng qua Unix socket. Chưa chạy trên hạ tầng thật. Tiếp theo kiểm tra phiên, giới hạn quyền đọc và xóa qua API.

## feat/local-accounts dựa trên #23

backend/src/accounts.ts, app.module.ts, frontend/src/Account.tsx và trang / thêm đăng ký, đăng nhập, đăng xuất cục bộ. npm run build, node tests/accounts.js đạt Chromium và PostgreSQL 17. Kiểm tra chặn origin khác, phiên cũ sau đăng xuất, hết hạn và cách ly hai phiên. Chỉ thử dữ liệu mẫu, chưa có xác minh email hay khôi phục. Tiếp theo lưu ghi chú có xác nhận.

## feat/private-notes dựa trên #24

backend/src/notes.ts và frontend/src/Notes.tsx chỉ lưu tiêu đề và văn bản theo xác nhận. Người dùng tải danh sách, xem, xóa bản riêng. npm run build, node tests/accounts.js và node tests/assignees.js đạt. Hai tài khoản Chromium trên PostgreSQL 17 riêng. B không đọc hoặc xóa được dữ liệu của A; A đọc lại sau tải trang và xóa thành công. Chưa có giới hạn dung lượng tài khoản, phân trang hay thu hồi dữ liệu trên thiết bị đã tải. Không bật ngoài môi trường thử.

## test/pg-restore trên #25
scripts/backup.sh xuất schema meting, tránh lưu phiên và mã tạm. bash tests/pg-drill.sh đạt trong PostgreSQL 16 cô lập không mạng, phục hồi biên bản đúng chủ và 0 phiên. Phải kiểm tra phục hồi thay vì chỉ đọc danh sách tệp. Chưa có lịch tự động hay kho lưu mã hóa chính thức. Xem TESTING.

## feat/email-verification trên #41
mail.ts, VerifyEmail.tsx, Account.tsx và 001.sql thêm xác minh email sau đăng nhập. npm run build và CHROMIUM_PATH=/usr/bin/chromium node tests/accounts.js với PostgreSQL socket tạm đạt. Kiểm tra chéo tài khoản, dùng lại mã và trạng thái trong DB. Chạy khi build chưa xong thiếu giao diện, cần đợi build. Thư chỉ giả lập, tài khoản vẫn chỉ chạy localhost. Chưa xác minh gửi thư thật.

## feat/password-recovery trên #42
mail.ts, accounts.ts, ResetPassword.tsx và tests/accounts.js thử quên mật khẩu với tài khoản đã xác minh. Thu hồi phiên và mã cũ trong cùng giao dịch, kiểm tra lại mật khẩu trước khi cấp phiên để tránh đăng nhập đồng thời. npm run build và node tests/accounts.js đạt với PostgreSQL cục bộ, Chromium và hộp thư giả. Từ chối mã đã dùng và mật khẩu cũ, giữ phiên của tài khoản còn lại. Chưa thử gửi thư thật, không bật công khai.

## feat/google-login trên #43
GoogleController dùng google-auth-library, PKCE, nonce, state một lần kèm cookie ngắn hạn, kiểm tra email đã xác minh, lưu Google subject riêng. Account.tsx chỉ hiển thị khi có cấu hình. 001.sql bổ sung cột, cập nhật bằng db:init. npm run build và node tests/accounts.js với PostgreSQL tạm đạt trước điều chỉnh hiển thị sau đăng xuất. Kiểm tra trùng email, email chưa xác minh, dùng lại callback và đăng nhập lại. Chờ chuyển trang hoàn tất thay vì chỉ đợi phản hồi. Nhà cung cấp giả, chưa kiểm thử thật. Kiểm tra tích hợp lại trên bản ghép tạm.
