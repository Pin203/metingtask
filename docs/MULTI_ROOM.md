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
