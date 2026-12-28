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

`npm test` chạy thêm tests/vietnamese.test.mjs. 10 nhóm tên, việc và hạn kết hợp với 10 kiểu phát biểu tạo 100 trường hợp. Đối chiếu đúng số việc, người, nội dung, hạn và việc giữ nguyên đoạn trích. Hai ca dùng cùng câu nhưng khác danh sách tên để kiểm tra mơ hồ. Không dùng tỷ lệ đạt để ước lượng độ chính xác của Whisper hoặc mô hình ngôn ngữ trên cuộc họp thật.
