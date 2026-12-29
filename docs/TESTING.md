# Kiểm thử theo phạm vi

Chạy từ thư mục gốc. Xem [README](../README.md) để cài bằng npm ci, cấu hình LiveKit cục bộ và Chromium. Dùng dữ liệu tổng hợp và thiết bị giả. Không dùng tài khoản thật, camera thật hay micro thật.

| Thay đổi | Lệnh | Điều cần kiểm tra |
| --- | --- | --- |
| Chỉ Markdown | `git diff --cached --check` sau khi stage | Kiểm tra thêm đích liên kết, tên tệp, cú pháp đầu tệp kỹ năng và đối chiếu lệnh trong package.json. |
| Quy tắc phòng, âm thanh | `npm test` | Biên dịch backend, consent, giới hạn phòng, chọn luồng, định dạng PCM và phản hồi phiên âm. |
| Phân công, thẻ việc | `npm run test:assignees` | Bản dựng thực, gợi ý Minh khi nghe “mình”, không tự duyệt, tách riêng hai hạn. |
| Phòng, thiết bị, chuyển tab | `npm run test:browser` | LiveKit localhost, hai phiên Chromium, giơ tay, chat, rút đồng ý, ba bản tải có tín hiệu, chuyển biên bản và chủ phòng. |
| Đóng gói hoặc cấu hình | `npm run build` | Kiểm tra biên dịch NestJS và xuất trang Next.js. |

Hai lệnh trình duyệt đều tự build. Chạy lần lượt để tránh cùng ghi thư mục đầu ra. Các bài Node không chạy mô hình Whisper. Khi sửa nhận dạng, thử riêng mẫu tiếng Việt đã biết lời và đối chiếu từng người, việc và hạn.

## Mốc kiểm thử trước đây

- Bản Next.js tại `91355ef` đã qua kiểm thử hai người dùng thiết bị giả. Ba bản thu dài khoảng 2,1 giây. Tín hiệu có dữ liệu chưa chứng minh chất lượng hội thoại thực tế.
- Trước khi chuyển sang NestJS và Next.js, thử 50 kết nối trên cùng máy, một nguồn phát, 49 bên nhận có dữ liệu âm thanh và video. Người thứ 51 bị từ chối. Chưa đo được 50 người cùng phát.
- Whisper Small nhận đúng Lan và Minh trên hai mẫu tổng hợp khi có gợi ý tên, vẫn nhận sai một số động từ. Đồng bộ Kanban thật chưa kiểm chứng.

Khi báo cáo, ghi commit, môi trường, lệnh đã chạy, tiêu chí đạt, lỗi còn lại và phần bỏ qua. Không chép kết quả cũ thành kết quả của phiên mới.

## Phòng 10 người cùng phát

Khởi động LiveKit local theo README và khai báo ba biến LIVEKIT cùng CHROMIUM_PATH. Từ thư mục gốc chạy `npm run test:load`. Dùng máy riêng cho bài thử, tránh chạy build khác cùng lúc. Mặc định thu 60 giây. Đặt `MEETING_SECONDS=3600` để thử một giờ nếu máy đủ bộ nhớ cho 11 bản ghi và bước giải mã. Với bản build đã có, dùng `node tests/load.js`.

Mười phiên Chromium dùng camera và micro giả trên cùng máy. Đo từ lúc mở trang đầu đến khi mỗi phiên có 9 kênh tiếng ở trạng thái live và 8 video từ xa có hình. Chủ phòng chuyển trang để kiểm tra camera thứ 9 rồi trở về. Trong khi ghi, lấy mẫu trạng thái mỗi 10 giây. Một người rút đồng ý để dừng. Mỗi bản ghi phải giải mã được, có tín hiệu và đạt ít nhất 90% thời gian đo từ khi cả phòng thấy chỉ báo ghi. Ngưỡng này là dấu hiệu phát hiện lỗi lớn, không chứng minh âm thanh liên tục hay đạt chất lượng phát hành.

Ghi số CPU, thời gian kết nối, thời lượng từng bản, lỗi và số máy thật. Bài này không đo mất gói, chia sẻ màn hình hay mạng di động. Vẫn cần kiểm thử phân tán trên nhiều thiết bị.

Để so sánh với tải video thấp, chạy `LOW_VIDEO=1 node tests/load.js` trên cùng bản dựng. Riêng bài thử này giới hạn đầu vào camera giả ở 320×240 và 10 khung hình/giây. Vẫn yêu cầu đủ 10 nguồn và kiểm tra cả 11 bản ghi như mặc định.

### Đối chiếu bản thu tại nguồn

Với LiveKit thử cục bộ theo README, chạy npm run build rồi FOCUS_VIDEO=1 MIC_BACKUP=1 node tests/load.js. Bài này phân bổ mỗi phiên nhận video của một người khác, kiểm tra 11 bản của chủ phòng và 9 bản tại máy khách. Dùng AUDIO_ONLY=1 cho thử nghiệm 10 micro không camera. Bài mặc định vẫn nhận 8 video. Không gộp điểm các chế độ. Bản dự phòng thuộc từng người và không tự gửi cho chủ phòng. Luôn xin phép trước khi chia sẻ. Nếu đóng tab khi chưa tải thì bản lưu sẽ mất.

### Đồng bộ bản dự phòng
Với LiveKit cục bộ, chạy npm run test:browser. Chromium giả lập máy khách khởi tạo bộ ghi chậm 300 ms. Kiểm tra tên tệp có độ trễ ít nhất 290 ms, mã phiên chung với chủ phòng và mã nguồn nối được với bản thu riêng. Rút đồng ý rồi thu lần nữa phải đổi mã phiên. Đây là phép thử mốc khởi động, chưa đo vị trí tiếng nói trong tệp. Thử dài cần phát tín hiệu chung ở đầu, giữa và cuối cuộc gọi rồi so sánh vị trí thực tế sau giải mã.

### Phục hồi cục bộ
Chạy npm run test:browser với LiveKit cục bộ. Kiểm tra không có cơ sở dữ liệu meeting-mic khi chưa bật lưu. Khách chọn thu dự phòng và lưu từng đoạn, tải lại khi đã lưu hai đoạn. Mở phòng khác trong cùng trình duyệt để kiểm tra danh sách trống. Quay lại liên kết cũ, tìm và giải mã âm thanh trước khi vào phòng. Xóa rồi tìm lại phải trống. Cần thử thêm khi bộ nhớ đầy, trên Safari, khi mất mạng và ghi dài.

### Giả lập mạng yếu
Dùng Chromium hỗ trợ RTCRtpScriptTransform, LiveKit cục bộ và WEAK_NETWORK=1 npm run test:browser. Khách Minh dùng khung 390×844, đặt trễ 180 ms, tải xuống 125000 byte/s, tải lên 90000 byte/s. Bộ thử loại một trong 20 khung âm thanh trước giải mã trong 12 giây, kiểm tra số khung đã loại, số gói nhận và năng lượng âm thanh tăng trong khi thử và sau khi bỏ giới hạn. Không đánh đồng mất khung tại trình duyệt với mất gói mạng thực tế. Chưa đo độ rõ lời thoại.

### Kiểm tra các PR cùng nhau

Từ thư mục gốc chạy `python3 scripts/preview-stack.py` với Git và Python 3 trên Linux. Cần có sẵn các commit ghi trong script (#44, #45, #32, #46, #27, #47, #37 và tổ tiên tương ứng). Chỉ đọc các phiên bản đó và dựng bản thử riêng trong /tmp. Không lấy nội dung đang sửa, không đổi nhánh hoặc cập nhật Git. Chỉ dùng các tệp Markdown từ nhánh tài khoản. Bản dựng này dành cho kiểm thử, không phải nhánh phát hành.

Khi đổi phiên bản, rà lại room-preview.patch. Các quyết định cần giữ gồm quyền vào phòng trước khi mở thiết bị, theo mã mời hiện hành khi lưu cục bộ, thu hồi đồng ý khi mất kết nối và không tự gửi lại mật mã. Chủ phòng cuối cùng rời phòng làm hết hiệu lực liên kết. Không tạo phòng mới nếu liên kết cũ bị từ chối. Trong bản thử tổng hợp, ca kết nối lại kiểm tra từ chối liên kết đã đóng, ca tự kết nối thành công và hủy nằm trên #40.

Trong thư mục được in ra, cài npm ci và khai báo PostgreSQL thử riêng qua METING_DATABASE_URL (localhost với socket riêng dưới /tmp), METING_LOCAL_ACCOUNTS=1, CHROMIUM_PATH và LiveKit cục bộ theo README. Dùng dữ liệu giả. Không chạy trên dữ liệu chính thức.

```sh
npm run db:init
npm test
node --test tests/remix.test.mjs tests/long-audio.test.mjs tests/speakers.test.mjs
npm run build
WEAK_NETWORK=1 node tests/browser.js
node tests/accounts.js
node tests/assignees.js
```

Không dùng cấu hình tài khoản cục bộ trong môi trường công khai. Các dịch vụ email, Google, AI và Kanban được mô phỏng. Kết quả kiểm thử tương thích không thay thế việc rà soát và phê duyệt từng PR.
