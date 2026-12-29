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

## test/meeting-load từ main 8c16a89

#14 và #15 đã vào main. Xem tests/load.js, package.json và docs/TESTING.md. Trên 1 máy Linux giới hạn 4 CPU, npm run build và node tests/load.js với LiveKit 1.8.4, 10 Chromium phát mic và camera giả. Mất 54,10 giây kể cả mở lần lượt từng phiên. Mỗi phiên nhận 9 kênh tiếng live và 8 video có hình, chủ phòng xem được camera thứ 9 ở trang 2. Sau 60,31 giây, có tín hiệu nhưng thiếu thời lượng cả 11 bản (nhóm 17,58 giây, chủ phòng 46,44 giây, mỗi khách 24,60 giây). Bài mặc định thất bại. Đã đổi kiểm tra consent sang chờ máy chủ xác nhận 10/10 để tránh đọc trạng thái ngay lúc đồng bộ.

Với LOW_VIDEO=1, sẵn sàng sau 42,14 giây, cửa sổ thu 60,05 giây. Nhóm 44,34 giây, mỗi khách 45,78 giây, chủ phòng 56,46 giây. Chỉ bản chủ phòng đạt ngưỡng 90%. Không suy ra chất lượng trên thiết bị riêng từ máy giả lập chung. Tiếp theo đo tách các máy phát khỏi máy ghi và kiểm tra CPU, mất gói, thời gian âm thanh so với đồng hồ trước khi thử một giờ.

## perf/meeting-media dựa trên #18

Thử giới hạn camera từ 8 người ở mức mục tiêu 160×120, tối đa 5 hình/giây. Trên máy 4 CPU với 10 người giả lập, bản nhóm 47,22/60,33 giây, khách 48,06 giây, chủ phòng 58,62 giây. Chạy SEPARATE_BROWSERS=1 node tests/load.js cho 10 trình duyệt riêng trên cùng máy, bản nhóm 42,66/60,50 giây và khách 42,60 giây. Cả hai lần không đạt. Tách tiến trình không đủ. Chưa đo trên nhiều thiết bị.
Sau đo, tách điều chỉnh camera khỏi hàng đợi xử lý rút đồng ý và cảnh báo nếu đồng hồ AudioContext chậm hơn 10% sau 5 giây. Đây là dấu hiệu sớm, không bảo đảm độ dài file. Cần đo lại khi có nhiều máy trước khi chốt chất lượng và thử 60 phút.
npm test đạt 6/6, npm run build và node tests/browser.js đạt với 2 phiên trên mã sau điều chỉnh.

## feat/audio-priority dựa trên #19
Thêm tùy chọn chỉ nhận một video mỗi trang và vẫn nghe cả phòng. npm run build đạt. FOCUS_VIDEO=1 node tests/load.js trên một máy 4 CPU với 10 phiên cùng phát, bản nhóm 50,28/60,03 giây, khách 52,68 giây. AUDIO_ONLY=1 node tests/load.js với 10 mic và không camera cho bản nhóm 31,38/60,13 giây. Cả hai không đạt, tắt video không đủ. Giữ mặc định 8 video và ngưỡng 90%. Tiếp theo thử bản dự phòng tại nguồn.

## feat/mic-backup dựa trên #28
Đã kiểm tra lại cùng #32 trên bản tạm. Khi dừng từ chủ phòng hoặc khách rút đồng ý, lần ghi kế tiếp cần chọn lại bản dự phòng. node tests/browser.js đạt 2 phiên. Chưa thử lại tải dài.
Thêm bản dự phòng tùy chọn tại máy khách trong frontend/src/meeting.js và trang /room. npm run build và node tests/browser.js đạt với 2 người sau khi sửa cách so khớp nhãn trong bài thử. FOCUS_VIDEO=1 MIC_BACKUP=1 node tests/load.js trên máy giới hạn 4 CPU đạt 19/20 bản có tín hiệu và thời lượng ≥90%. Trong 60,039 giây, 9 bản dự phòng 59,46–59,76 giây, micro chủ 59,46 giây, 9 bản khách thu ở chủ 55,8 giây. Bản nhóm 53,76 giây nên bài vẫn thất bại. Không suy ra chất lượng từ 1 phút. Cần thử nhiều máy và đo lệch thời gian trước khi cân nhắc ghép các tệp do khách chủ động chia sẻ.

## Việc tiếp theo

Sau khi đối chiếu #14, làm mục 2 trong [lộ trình](ROADMAP.md) trên PR riêng. Chuyển thẻ việc sang React, bỏ dấu duyệt khi đổi người hoặc hạn và chỉ xuất CSV các việc đã duyệt.

## Cách cập nhật

Thay thế nội dung đã lỗi thời. Ghi mốc mã, nhánh và PR, tệp đổi, lý do, cách đã thử, lệnh và kết quả, điều còn vướng và bước kế tiếp. Không sao chép log thô hoặc thông tin cuộc họp.

## feat/backup-sync trên #29 (47106be)
hub.ts và meeting.js dùng mã phiên và mốc chung cho tên tệp nhóm, từng người và bản dự phòng. Trước đây khách luôn ở giây 0. Đo trước lúc tạo MediaRecorder khiến ca chậm 300 ms sai, chuyển sau khởi tạo đã đạt. Đã chạy npm test (6/6), npm run build, node tests/browser.js (Chromium hai người, hai lần thu, rút đồng ý, chuyển chủ), FOCUS_VIDEO=1 MIC_BACKUP=1 node tests/load.js với LiveKit cục bộ. 10 người giả lập cùng máy phát và nhận, mỗi người xem một camera từ xa. 20/20 tệp có tín hiệu và đủ 90% thời lượng, nhóm 59,4/60,032 giây. Chưa chứng minh cải thiện chất lượng, chưa thử 60 phút. Tiếp theo lưu từng đoạn có đồng ý, kiểm tra phục hồi và đo độ trôi âm thanh thực tế.

## feat/local-recovery trên #33 (15fb2e3)
recovery.js, meeting.js và room/page.tsx cho khách chọn lưu micro theo đoạn, tìm lại và xóa. Trước đây tải lại làm mất toàn bộ phần trong RAM. npm test 6/6, npm run build và node tests/browser.js đạt với LiveKit cục bộ. Chromium giải mã 1,98 giây từ hai đoạn sau khi tải lại giữa lúc thu. Đã thử không bật lưu, phòng khác và xóa. Phải kiểm tra giải mã vì có tệp chưa đảm bảo phát được. Chưa thử điện thoại, mất mạng thật, 60 phút hoặc khôi phục bản nhóm. Tiếp theo kiểm tra mất kết nối và bộ nhớ đầy.

## feat/group-recovery trên #34
Chủ phòng có thể bật lưu bản nhóm theo đoạn. Tắt khi kết thúc thu. Thông báo trước khi đồng ý. Đổi room/page.tsx, meeting.js, recovery.js và tests/browser.js. npm test 6/6 và npm run test:browser đạt. Sau khi khách tải lại, chủ phòng tải lại và giải mã được bản nhóm có tín hiệu. Dùng chung trình duyệt và liên kết vẫn có thể đọc dữ liệu. Chưa kiểm tra bộ nhớ đầy. Không suy ra độ bền một giờ từ bài thử ngắn.

## fix/storage-quota trên #35
recovery.js giữ nguyên nguyên nhân lỗi khi ghi từ callback IndexedDB. tests/browser.js mô phỏng QuotaExceededError ở đoạn thứ hai. Lần đầu mất mã lỗi trong callback, sau sửa npm run test:browser đạt. Kiểm tra cảnh báo, một đoạn còn lưu và giải mã bản dài hơn trong RAM. Chưa thử ổ đĩa đầy thật. Không đóng tab trước khi tải tệp.

## feat/signal-rejoin trên #36
room/page.tsx và meeting.js thêm lựa chọn thử lại kết nối /signal khi mã đóng 1006, 1012, 1013, tối đa bốn lần (1, 2, 4, 8 giây), trừ lúc chia sẻ màn hình. Giữ biên bản và bản ghi trong tab, dừng ghi, hủy đồng ý, vào lại không có thiết bị. Cách giữ track cũ làm nút mic sai sau kết nối. Nay chỉ xin lại thiết bị khi bấm. npm run test:browser đạt, tests/browser.js mô phỏng 1012 qua Playwright, kiểm tra bật mic lại và hủy. Chưa thử rớt cả mạng, mất LiveKit hoàn toàn hay điện thoại. Khi tích hợp #32 cần giữ xử lý mã từ chối và không tự gửi lại mật mã.

## test/weak-network trên #40
tests/weak-network.js và tests/browser.js. CDP packetLoss không cho thấy gói mất ở WebRTC, do đó không dùng cờ này làm bằng chứng. Sau build, WEAK_NETWORK=1 node tests/browser.js đạt với Chromium 156. Nhận 595 gói, chủ động bỏ 29 khung trước giải mã, năng lượng âm thanh vẫn tăng. Chưa dùng điện thoại thật. Kiểm tra thêm Safari và mạng di động.

## test/release-stack trên #45
scripts/preview-stack.py và room-preview.patch dựng thư mục kiểm thử tạm, cố định mã của bảy nhánh. Cách chạy trong TESTING.md. Năm tệp xung đột khi kết hợp #32 với #45, đã xử lý cho bản thử, không thay đổi nhánh nguồn. Lần đầu Playwright chặn cả thông báo đóng từ máy chủ, sửa để chuyển tiếp khi không chủ động gây ngắt. Bản dựng lại từ đầu với npm ci --offline đạt npm test 110/110 (100 câu tiếng Việt theo quy tắc), ba bài âm thanh FFmpeg, build, WEAK_NETWORK=1 node tests/browser.js, node tests/accounts.js và node tests/assignees.js. Chromium nhận 601 gói, loại 30 khung trước giải mã. PostgreSQL và LiveKit cục bộ, giả lập email, Google, Whisper, Qwen và Kanban. Không tự merge. Chưa đánh giá bản công khai. Phiên thử tải dài đang dùng riêng bản #35.
