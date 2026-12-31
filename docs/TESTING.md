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

### Hai lần thử 10 người trong một giờ

Chromium dùng thiết bị giả trên cùng máy 4 CPU với LiveKit cục bộ. Mỗi người phát mic và camera, nhận chín nguồn âm thanh và xem một camera từ xa. Chạy sau build bằng `FOCUS_VIDEO=1 MIC_BACKUP=1 MEETING_SECONDS=3600 node tests/load.js`. Chủ phòng thu nhóm và 10 mic riêng, 9 khách chọn thu dự phòng. Chưa bật lưu IndexedDB trong bài tải này.

| Thời lượng (giây) | decddb3, có tác vụ khác cùng máy | 0441c50, không build song song |
| --- | ---: | ---: |
| Cửa sổ đo | 3600,014 | 3600,015 |
| Bản nhóm | 3556,26 | 3594,48 |
| Mic chủ phòng | 3588,24 | 3597,60 |
| 9 mic từ xa | 3568,02 | 3594,72 |
| 9 dự phòng | 3584,94–3588,06 | 3597,54–3597,78 |

Mỗi lần có đủ 20 tệp, có tín hiệu và vượt ngưỡng 90%. Lần hai đồng hồ âm thanh báo trễ 5,9 giây. Quét toàn bộ mẫu giải mã mono 16 kHz cho thấy khoảng liên tục có biên độ tuyệt đối không quá 0,001 dài nhất 0,34725 giây trong 20 tệp, riêng bản nhóm 0,09694 giây. Lần đầu chưa quét toàn bộ. Phiên điều khiển cloud gián đoạn ở lần hai, xác nhận tiến trình vẫn chạy và kiểm tra lại đủ 20 kết quả sau khi hoàn tất.

Chênh lệch giữa đồng hồ và tệp không cho biết chính xác lời nào bị thiếu. Hai lần thử có tải nền khác nhau. Cảnh báo chỉ phát hiện trễ, chưa chứng minh nguyên nhân hoặc sửa được độ lệch. Trước khi phát hành cần đo bằng âm thanh đánh dấu theo thời gian trên thiết bị riêng qua mạng thực.

### Nhiều phòng đồng thời

Cần Linux cgroup v2, Chromium, LiveKit cục bộ ở ws://127.0.0.1 và cấu hình theo README. Sau npm run build chạy lần lượt, mỗi lần đợi trình duyệt đóng hết.

```sh
ROOMS=2 PEERS=5 MEETING_SECONDS=15 node tests/multi-room.js
ROOMS=5 PEERS=5 MEETING_SECONDS=30 node tests/multi-room.js
ROOMS=5 PEERS=10 MEETING_SECONDS=60 node tests/multi-room.js
ROOMS=5 PEERS=10 PUBLISHERS=2 MEETING_SECONDS=60 node tests/multi-room.js
```

Mỗi phòng dùng một Chromium với âm giả riêng, mỗi người một trang và ngữ cảnh. Người phát dùng camera giả 160×120 tối đa 5 khung/giây. Mỗi người xem một camera khác, nhận tất cả mic còn lại. Kiểm tra danh sách, tin nhắn, điểm màu của hình, số luồng RTP tăng byte và âm chủ đạo trong bản ghi nhóm. Ngắt một khách ở phòng đầu tiên, bốn phòng khác vẫn phải ghi. Không suy ra bảo mật tuyệt đối từ lấy mẫu. Mốc 90% tính theo đồng hồ MediaRecorder từng phòng, không theo thời gian ngủ của bài thử.

CPU trung bình và RAM ẩn danh cuối khoảng đo bao gồm toàn bộ cgroup, cả máy chủ và trình duyệt. Mbps là tổng byte RTP nhận có thể đối chiếu, không gồm đầy đủ chi phí đường truyền. Không dùng kết quả để tính dung lượng máy chủ thật.

Trước tối ưu trên 4 CPU, hai phòng năm người đạt 40 luồng âm thanh và 10 video trong bài thử sơ bộ 15 giây. Năm phòng năm người đạt 100 và 25, dùng 4 CPU, 3,11 GiB RAM ẩn danh và 8,16 Mbps, cả năm bản nhóm dưới 90%. Năm phòng mười người cùng phát đã có 50 trang vào phòng nhưng có lỗi NEGOTIATE_FAILED và hết 90 giây chờ bật nút ghi. Năm phòng mười người, hai người phát mỗi phòng, đạt 90 và 50, 4 CPU, 4,90 GiB, 7,40 Mbps. Bản nhóm dài 48,12–51 giây trên 64,46–66,99 giây. Chưa đủ cho ghi ổn định.

### Tối ưu giọng nói trên test/multi-room

Cùng máy Linux 4 CPU, Chromium giả lập và LiveKit cục bộ. Các lệnh như trên, bổ sung ROOMS=5 PEERS=2 MEETING_SECONDS=60 node tests/multi-room.js. Mỗi phòng mỗi người xem một camera. Tỷ lệ là giây giải mã chia giây đồng hồ của bộ ghi từng phòng, gồm cả thời gian chờ các phòng khác. Các phép đo ngắn, một lần mỗi cấu hình, chưa đủ xác nhận độ ổn định dài hạn.

| Phòng × người | Người phát mỗi phòng | Giây yêu cầu | Luồng nhận âm / hình | CPU | RAM ẩn danh GiB | Mbps nhận | Thời lượng bản nhóm |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2 × 5 | 5 | 15 | 40 / 10 | 1,70 | 1,47 | 2,06 | 99,46–99,55% |
| 5 × 2 | 2 | 60 | 10 / 10 | 1,61 | 1,65 | 0,55 | 99,65–99,92% |
| 5 × 5 | 5 | 30 | 100 / 25 | 3,99 | 3,11 | 4,73 | 95,73–96,49% |
| 5 × 10 | 2 | 60 | 90 / 50 | 4,00 | 4,84 | 3,99 | 93,55–94,32% |

Ở các dòng trên, mẫu hình và âm chủ đạo đúng phòng, đúng danh sách và chat. Sau khi đóng trang khách ở phòng đầu, các phòng còn lại vẫn có chỉ báo ghi và xuất được âm thanh. Không thử cách ly database hay AI bằng bài này.

**5 × 10 cùng phát chưa đạt.** Cả 50 trang vào phòng nhưng hết 90 giây đợi đủ nguồn âm và hình trước ghi. LiveKit ghi nhận NEGOTIATE_FAILED. Không suy ra máy chủ độc lập chỉ hỗ trợ từng đó người. Cần tách các máy phát tải, máy thu và LiveKit trước khi quyết định dung lượng triển khai. Với 50 người và hai nguồn mỗi phòng, bản thu còn ngắn 3,66–4,33 giây. Chưa đánh giá độ rõ lời nói hoặc chất lượng chép lời ở 24 kbps.
