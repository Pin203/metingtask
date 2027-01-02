### Ghép bản thu trên máy cá nhân

Cần Node 22 và FFmpeg. Chỉ dùng các bản thu mà người tham gia đồng ý chia sẻ. Tạo thư mục riêng, đặt các tệp micro cùng lần ghi vào đó, giữ nguyên tên tải xuống. Chạy từ thư mục dự án.

```sh
node scripts/remix.mjs ketqua.wav thu/*_track-* thu/*_backup-*
```

Bỏ mẫu không có tệp tương ứng. Công cụ từ chối bản nhóm, bản chưa đồng bộ, tệp khác phiên và hai bản cùng loại của cùng người. Nếu một người có cả hai loại, dùng bản có thời lượng giải mã dài hơn, ưu tiên track khi bằng nhau. Căn theo mốc bắt đầu rồi ghép thành WAV mono 16 kHz. Không ghi đè. Cần nghe lại vì thời lượng không phát hiện được khoảng lặng bất thường hoặc sai lệch đồng hồ. Không khôi phục tiếng đã mất ở cả hai nguồn. Chỉ dùng tệp tin cậy. Chạy thử bằng `node --test tests/remix.test.mjs`.

### Phiên âm tệp lớn trên máy cá nhân

Chạy Whisper.cpp với mô hình tiếng Việt ở 127.0.0.1 cổng 8080, có FFmpeg và Node 22. Chỉ xử lý tệp tin cậy đã được đồng ý. Chạy `node scripts/transcribe.mjs ketqua.wav bienban.txt --local-whisper`. Dùng được với WAV, WebM, OGG, M4A. Công cụ gửi lần lượt từng phút cho Whisper cục bộ và ghi ngay văn bản kèm số giây vào tệp mới. Nếu dừng giữa chừng, kiểm tra phần đã lưu và dùng tên mới khi làm lại. Câu ở ranh giới hai phút có thể bị cắt. Rà lại tên, hạn và lời thoại trước khi phân việc. Giới hạn trên nút phiên âm trong trang họp vẫn giữ nguyên.

### Biên bản theo từng micro

Nếu Whisper cục bộ hỗ trợ verbose_json kèm segments và start theo giây, có thể chạy `node scripts/speakers.mjs --local-whisper loi.txt thu/*_track-*` với các micro đã được phép xử lý. Dùng đúng một tệp đã đồng bộ cho mỗi người, thay bản riêng bằng bản dự phòng nếu cần. Giữ nguyên tên tệp. Chương trình cộng độ lệch đầu tệp và sắp xếp lời theo thời gian. Đối chiếu sáu ký tự đầu mã micro với nhãn trong phòng. Đây là nguồn thu, không xác thực danh tính người nói. Người ngồi chung máy hoặc tiếng vọng có thể làm gán sai. Chỉ duyệt sau khi nghe lại.

### Thử bù khoảng lặng từ bản dự phòng

Chỉ dùng với sự đồng ý của người cung cấp cả hai bản. Ví dụ `node scripts/remix.mjs nghe-thu.wav --repair-silence thu/*_track-* thu/*_backup-*`. Tùy chọn này tìm khoảng âm dưới −60 dB kéo dài ít nhất một giây trên nguồn dài hơn, chừa 100 mili giây hai đầu và chỉ chèn phần trùng thời gian từ nguồn thứ hai cùng người. Các nguồn phải còn đúng mốc. Một khoảng im lặng có thể là chủ ý. Kiểm tra lại trước khi chia sẻ vì có thể thu cả tiếng nền, lời ngoài cuộc họp hoặc tiếng vọng. Không tự bật, không ghi đè. Không xử lý đoạn bị cắt mất thời lượng hoặc cả hai nguồn đều thiếu.

### Ghi trên từng máy

Chọn **Ghi trên từng máy** trước khi đồng ý trên tất cả thiết bị, kể cả máy chủ phòng. Bật ít nhất một micro. Tùy chọn lưu từng đoạn chỉ dùng trên máy riêng để có thể khôi phục sau khi tải lại. Chủ phòng bấm **Ghi trên từng máy**. Khi một người rút đồng ý hoặc rời phòng, phiên ghi dừng. Máy không có micro không tạo tệp. Chế độ này bỏ bước trộn trực tiếp và không có bản nhóm dự phòng. Nếu cần bản nhóm, dùng chế độ thông thường.

Mỗi người tải tệp micro, giữ nguyên tên và chỉ chuyển cho người ghép khi đồng ý. Không tự tải lên. Dùng lệnh ghép với các tệp cùng phiên, ví dụ `node scripts/remix.mjs cuoc-hop.wav thu/*_backup-*`. Kiểm tra đủ tệp và nghe lại trước khi phiên âm. Phần kiểm tra tự động trên trình duyệt chỉ giải mã bản riêng tối đa 8 MB và 5 phút. Tệp dài hơn cần kiểm tra ngoại tuyến. Tệp có thể thiếu tiếng dù đủ thời lượng. Nút Whisper trên trang họp chỉ hoạt động sau khi rời phòng. Duyệt lại nội dung và người nhận trước khi phân việc.
