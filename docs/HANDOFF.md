# Bàn giao MetingTask

Đọc [AGENTS.md](../AGENTS.md) rồi đối chiếu Git và PR. Ưu tiên trạng thái thực tế nếu tài liệu đã cũ.

## Thử tải riêng trên test/isolated-recorders sau #62

Đã thêm tùy chọn CAMERA_LITE=1 dành cho ứng dụng có #65. Xem [bài nhiều phòng](MULTI_ROOM.md) để tách số camera khỏi số micro.

Xem [lệnh và kết quả](MULTI_ROOM.md). Tách CPU giúp kiểm tra kịch bản 5 phòng × 10 người, 2 người phát mỗi phòng trong 60 giây. Đã đạt, nhưng 10 người cùng phát chưa đạt. Không dùng kết quả ngắn thay cho kiểm tra 60 phút.

## Sau khi #53–61 vào main 0c22a10

Nhánh perf/room-budget thêm lựa chọn ngừng nhận camera. npm test đạt 111, npm run build và WEAK_NETWORK=1 node tests/browser.js đạt. Xem [kết quả tải](MULTI_ROOM.md). 5 × 2 đạt, 5 × 10 chỉ âm có đủ 450 luồng nhưng hụt hơn nửa thời lượng. Tách tải tạo bởi trình duyệt trước khi ước tính dung lượng. Chưa đo thiết bị thật.

## Điểm tiếp tục từ main af47b10

Kiểm tra trạng thái PR trên GitHub trước khi làm. Các PR dưới đây đều nhắm vào main. Ưu tiên phòng họp trước kiểm thử nhiều phòng và tài khoản trước sao lưu. Các phần sửa chung vòng đời phòng và ghi âm được giữ cùng nhau để tránh ghi đè khi xử lý xung đột.

- [#53](https://github.com/Pin203/metingtask/pull/53) Kiểm soát vào phòng và phục hồi ghi âm khi mất kết nối (từ #19, #20, #22, #28, #29, #30, #31, #32, #33, #34, #35, #36, #40, #45, #50, #52).
- [#54](https://github.com/Pin203/metingtask/pull/54) Kiểm thử nhiều phòng đồng thời và đo chất lượng bản thu (từ #51).
- [#55](https://github.com/Pin203/metingtask/pull/55) Tài khoản, xác minh email và lưu biên bản riêng trên PostgreSQL (từ #23, #24, #25, #42, #43, #44).
- [#56](https://github.com/Pin203/metingtask/pull/56) Sao lưu và kiểm tra khôi phục PostgreSQL (từ #41).
- [#57](https://github.com/Pin203/metingtask/pull/57) Duyệt việc sau cuộc họp, xem đoạn liên quan và thử bảng Kanban cục bộ (từ #21, #26, #46).
- [#58](https://github.com/Pin203/metingtask/pull/58) Kiểm thử nhận diện người được giao việc bằng tiếng Việt (từ #27).
- [#59](https://github.com/Pin203/metingtask/pull/59) Đóng gói ứng dụng họp bằng Docker (từ #37).
- [#60](https://github.com/Pin203/metingtask/pull/60) Xử lý bản thu ngoại tuyến, bù khoảng lặng và phiên âm theo micro (từ #38, #39, #47, #49).

#19 đã ghép vào nhánh cũ, phần thiếu trên main nằm trong PR phòng họp. #48 là công cụ ghép thử các nhánh cũ, không dùng cho bộ mới. Giữ các nhánh cũ để đối chiếu.

Đã mô phỏng ghép bằng git merge-tree, so mã với bản thử và kiểm tra git diff --check. Bản kết hợp qua npm run test:db, npm test (111), 4 kiểm thử âm thanh, npm run build, kiểm thử trình duyệt với mạng yếu giả lập, tài khoản, duyệt việc và 2 phòng × 2 người trong 10 giây. Chạy cục bộ với Chromium, LiveKit và PostgreSQL. Chưa xác nhận tải 5 phòng × 10 người, thiết bị thật, Google, email, Whisper hay Qwen thật. Không kết nối Fulltask. Chưa chạy lại Docker, phục hồi PostgreSQL hoặc bài ghi một giờ trong đợt này.

Tiếp theo, kiểm tra lại sau mỗi lần chủ dự án ghép PR và đo riêng thời lượng bản ghi của mỗi phòng trước khi tăng tải.

## Lịch sử trước đợt rà soát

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

## test/meeting-load từ main 8c16a89

#14 và #15 đã vào main. Xem tests/load.js, package.json và docs/TESTING.md. Trên 1 máy Linux giới hạn 4 CPU, npm run build và node tests/load.js với LiveKit 1.8.4, 10 Chromium phát mic và camera giả. Mất 54,10 giây kể cả mở lần lượt từng phiên. Mỗi phiên nhận 9 kênh tiếng live và 8 video có hình, chủ phòng xem được camera thứ 9 ở trang 2. Sau 60,31 giây, có tín hiệu nhưng thiếu thời lượng cả 11 bản (nhóm 17,58 giây, chủ phòng 46,44 giây, mỗi khách 24,60 giây). Bài mặc định thất bại. Đã đổi kiểm tra consent sang chờ máy chủ xác nhận 10/10 để tránh đọc trạng thái ngay lúc đồng bộ.

Với LOW_VIDEO=1, sẵn sàng sau 42,14 giây, cửa sổ thu 60,05 giây. Nhóm 44,34 giây, mỗi khách 45,78 giây, chủ phòng 56,46 giây. Chỉ bản chủ phòng đạt ngưỡng 90%. Không suy ra chất lượng trên thiết bị riêng từ máy giả lập chung. Tiếp theo đo tách các máy phát khỏi máy ghi và kiểm tra CPU, mất gói, thời gian âm thanh so với đồng hồ trước khi thử một giờ.

## Việc tiếp theo

Sau khi đối chiếu #14, làm mục 2 trong [lộ trình](ROADMAP.md) trên PR riêng. Chuyển thẻ việc sang React, bỏ dấu duyệt khi đổi người hoặc hạn và chỉ xuất CSV các việc đã duyệt.

## Cách cập nhật

Thay thế nội dung đã lỗi thời. Ghi mốc mã, nhánh và PR, tệp đổi, lý do, cách đã thử, lệnh và kết quả, điều còn vướng và bước kế tiếp. Không sao chép log thô hoặc thông tin cuộc họp.

## fix/task-extraction từ main 8c16a89

#14 và #15 đã vào main. Trong frontend/src/assignees.ts, tách nhãn người nói khỏi nội dung phân tích nhưng giữ trích dẫn. Bỏ câu hỏi có dấu hỏi và một số mẫu phủ định. Chỉ bỏ việc bị hủy khi khớp duy nhất nội dung trong bản nháp. Đây là quy tắc theo mẫu, chưa hiểu mọi cách đổi ý. Không xóa thẻ trên máy chủ.
Ba ca mới trong tests/assignees.test.mjs từng thất bại trước sửa. Sau sửa npm test đạt 10/10, npm run test:assignees đạt trên Chromium. Chưa chạy mô hình thật. Tiếp theo kiểm tra bằng chứng cho đề xuất AI, đặc biệt khi câu trích dẫn đúng nhưng hành động sai.
