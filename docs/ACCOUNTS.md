## PostgreSQL tùy chọn cho MetingTask

Dùng PostgreSQL 17 riêng cho dữ liệu thử nghiệm. Đặt METING_DATABASE_URL trong môi trường máy chủ, không đưa vào mã nguồn hoặc biến NEXT_PUBLIC. Dùng TLS có xác thực máy chủ nếu kết nối từ xa. Chạy `npm run db:init` để tạo schema meting trên database mới và `npm run test:db` để kiểm tra xóa liên đới trong giao dịch tự hoàn tác. Script khởi tạo không nâng cấp bảng cũ. Tách tài khoản quản trị schema khỏi tài khoản ứng dụng khi triển khai.

Chỉ lưu ghi chú khi chủ tài khoản bấm lưu. Không tự lưu chat, âm thanh hay người tham gia. Người đăng nhập chỉ được đọc và xóa ghi chú của mình. Dữ liệu thử nghiệm giữ đến khi chủ sở hữu xóa hoặc môi trường thử nghiệm được hủy. Cần chính sách hết hạn, xóa bản sao lưu và kiểm tra khôi phục trước khi dùng dữ liệu thật.

### Tài khoản cục bộ

Sau khi khởi tạo cơ sở dữ liệu, đặt METING_LOCAL_ACCOUNTS=1 và METING_DATABASE_URL cho backend khi chạy thử. Mở trang / bằng 127.0.0.1, mở Tài khoản thử nghiệm. Có thể dùng ứng dụng với tư cách khách. Không dùng mật khẩu thật. Phiên cookie HttpOnly, SameSite Strict hết hạn sau 12 giờ. Giới hạn 12 lần thử/phút cho toàn bộ máy thử. Đăng xuất kết thúc phiên hiện tại.

Không công khai qua proxy. Tính năng tắt trong production.  Chỉ chạy `node tests/accounts.js` sau build với PostgreSQL riêng cho kiểm thử qua Unix socket tại /tmp, URL có hostname localhost và tham số host chỉ tới thư mục socket, CHROMIUM_PATH trỏ tới Chromium.

### Email thử nghiệm
Chỉ dùng tài khoản localhost. Cập nhật schema thử bằng npm run db:init. Máy chủ dùng METING_SMTP_HOST, METING_SMTP_USER (địa chỉ gửi), METING_SMTP_PASSWORD cho SMTP TLS cổng 465. Không điền khóa vào mã nguồn. Không dùng dịch vụ thật khi chưa được phép. Khi chạy tests/accounts.js, tests/mailbox.js thay kết nối SMTP bằng hộp thư trong tiến trình. Chờ npm run build hoàn thành trước khi chạy. Mã 15 phút dùng một lần, chỉ lưu dấu băm, cách nhau ít nhất một phút mỗi lần gửi.

### Google (tài khoản cục bộ)
Chỉ bật khi có METING_GOOGLE_ID và METING_GOOGLE_SECRET ở máy chủ. Cần cấu hình chính xác URL chuyển hướng dạng http://127.0.0.1:4173/account/google/callback. Không đưa mã bí mật ra trình duyệt. Chỉ yêu cầu openid và email. Không liên kết tự động bằng email. Người dùng đã đăng ký bằng mật khẩu tiếp tục dùng mật khẩu. Bài tests/accounts.js chặn điều hướng Google, thay nhà cung cấp bằng tests/google-provider.js và chỉ dùng dữ liệu giả. Chưa thử đăng nhập với tài khoản thật.
