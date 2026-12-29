# Quyết định kỹ thuật

| Lựa chọn hiện tại | Lý do | Giới hạn và lúc cần xem lại |
| --- | --- | --- |
| Next.js App Router xuất trang tĩnh, NestJS phục vụ cùng cổng | Dùng chung nguồn cho giao diện và WebSocket. Giữ URL mời cũ. | Không có xử lý Next.js theo từng yêu cầu trên máy chủ. Xem lại nếu cần trang động phía server. |
| NestJS trên Node.js và WebSocket chuẩn | Tách cấp vé, quản lý kết nối và phục vụ trang. Giữ giao thức hiện có. | Trạng thái ở RAM chỉ phù hợp một tiến trình. Cần thiết kế đồng bộ khi chạy nhiều máy. |
| LiveKit SFU | Mỗi máy phát lên máy chủ, máy chủ chuyển tiếp tới người nhận. Giảm băng thông tải lên so với kết nối từng cặp. | Máy chủ chịu tải chuyển tiếp. Cần đo lại khi thay đổi số bên phát hoặc chất lượng video. |
| Whisper cục bộ và duyệt trước khi giao | Người dùng quyết định khi nào phiên âm. Tên thành viên giúp nhận dạng tiếng Việt. | Mô hình vẫn nghe sai. Không dùng tên gần giống để tự động gán tài khoản. |
| Bàn giao ngắn và tài liệu tách theo việc | Phiên mới đọc trạng thái hiện tại mà không cần nạp toàn bộ hội thoại. | Phải đối chiếu Git và cập nhật khi đổi luồng. Không đảm bảo mức tiết kiệm token cụ thể. |

Khi thêm quyết định, ghi vấn đề thực tế, phương án đã cân nhắc, lý do chọn, giới hạn và cách kiểm chứng. Phân biệt đề xuất với tính năng đã chạy.

## Mốc bắt đầu bản thu dự phòng

Đồng hồ trên hai thiết bị có thể lệch nhau. Dùng thời gian đã trôi qua trên máy chủ từ lúc chủ phòng được phép ghi, cộng với ước tính độ trễ một chiều bằng nửa thời gian khứ hồi. Mỗi máy đo sau khi khởi tạo bộ ghi để tránh tính thời gian khởi tạo vào độ trễ. Chỉ trao đổi mã phiên và thời gian, không tải âm thanh lên. Mã phiên khác khóa mời và đổi sau mỗi lần ghi.

Tên tệp chứa mã phiên, nguồn (group, track hoặc backup), độ trễ bắt đầu theo mili giây và hậu tố ngẫu nhiên. Ghép track và backup theo cùng mã người trong phiên. Nếu chưa nhận phản hồi, hậu tố _unsynced báo mốc tạm theo lúc nhận thông báo. Độ trễ hai chiều không đều, bộ mã hóa và đồng hồ âm thanh trôi theo thời gian vẫn gây sai số. Mốc này chỉ dùng để căn sơ bộ.
