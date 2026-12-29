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

### Sao lưu PostgreSQL
Dùng Bash trên Linux, pg_dump và pg_restore tương thích với phiên bản máy chủ. Chọn đúng PGHOST, PGPORT, PGUSER, PGDATABASE của MetingTask, dùng tệp mật khẩu riêng được bảo vệ. Chạy `bash scripts/backup.sh /duong-dan-rieng/ban-moi.dump` trên ổ mã hóa. Tệp có email, mật khẩu đã băm và nội dung biên bản, chưa được mã hóa bởi script. Không chia sẻ hoặc đưa vào Git. Không sao lưu dữ liệu phiên và mã tài khoản tạm thời. Không có âm thanh lưu trong trình duyệt.

Dùng `pg_restore --single-transaction --exit-on-error --no-owner --no-privileges --dbname=meting_restore_test /duong-dan-rieng/ban-moi.dump` vào cơ sở dữ liệu thử mới trống. Kiểm tra vai trò, chủ sở hữu, số dòng và quyền truy cập trước khi sử dụng. Không khôi phục đè dữ liệu đang chạy. Chạy `bash tests/pg-drill.sh` để thử hoàn toàn bằng dữ liệu mẫu trong Docker, không dùng kết nối thật.

### Email thử nghiệm
Chỉ dùng tài khoản localhost. Cập nhật schema thử bằng npm run db:init. Máy chủ dùng METING_SMTP_HOST, METING_SMTP_USER (địa chỉ gửi), METING_SMTP_PASSWORD cho SMTP TLS cổng 465. Không điền khóa vào mã nguồn. Không dùng dịch vụ thật khi chưa được phép. Khi chạy tests/accounts.js, tests/mailbox.js thay kết nối SMTP bằng hộp thư trong tiến trình. Chờ npm run build hoàn thành trước khi chạy. Mã 15 phút dùng một lần, chỉ lưu dấu băm, cách nhau ít nhất một phút mỗi lần gửi.

### Google (tài khoản cục bộ)
Chỉ bật khi có METING_GOOGLE_ID và METING_GOOGLE_SECRET ở máy chủ. Cần cấu hình chính xác URL chuyển hướng dạng http://127.0.0.1:4173/account/google/callback. Không đưa mã bí mật ra trình duyệt. Chỉ yêu cầu openid và email. Không liên kết tự động bằng email. Người dùng đã đăng ký bằng mật khẩu tiếp tục dùng mật khẩu. Bài tests/accounts.js chặn điều hướng Google, thay nhà cung cấp bằng tests/google-provider.js và chỉ dùng dữ liệu giả. Chưa thử đăng nhập với tài khoản thật.
