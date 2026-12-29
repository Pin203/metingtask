# metingtask

Ứng dụng thu âm cuộc họp và tổng hợp công việc theo người phụ trách. Chỉ ghi âm khi tất cả người tham gia đã đồng ý.

## Phòng video qua LiveKit SFU

Mỗi máy gửi media đến LiveKit. Ứng dụng nhận âm thanh cả phòng và tối đa 8 ô video từ xa mỗi trang. Máy chủ Node quản lý lời mời, chat, giơ tay, quyền chủ phòng và đồng ý ghi âm. Giới hạn ứng dụng là 50 người kể cả chủ phòng. Chưa đo tải với 50 máy.

### Thử trên một máy

Cần Node.js 22 và LiveKit Server cài riêng. Trong terminal đầu chạy `livekit-server --dev --bind 127.0.0.1 --node-ip 127.0.0.1 --config-body 'rtc: {enable_loopback_candidate: true}'`. Cấu hình mẫu dưới đây chỉ dành cho máy thử cục bộ. Không dùng khóa dev trên mạng công khai.

```sh
npm ci
export LIVEKIT_URL=ws://127.0.0.1:7880
export LIVEKIT_API_KEY=devkey
export LIVEKIT_API_SECRET=secret
npm start
```

Mở http://127.0.0.1:4173/room và sao chép liên kết sang cửa sổ thứ hai. Chọn thiết bị trước khi vào phòng. Chia sẻ màn hình sẽ tắt camera của bạn. Bật lại camera sau khi dừng chia sẻ nếu muốn.

### Kiểm tra

- `npm test` kiểm tra logic phòng với socket giả, gồm ngưỡng 50 và 51.
- Giữ LiveKit chạy cục bộ. Trong môi trường có ba biến ở trên, chạy `npx playwright install chromium` rồi `npm run test:browser`. Nếu Chromium đã có trên Linux, có thể dùng `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser`. Cấu hình ICE loopback ở trên dành cho hai phiên trên cùng máy, đã thử với LiveKit 1.8.4. Bài thử kiểm tra thời lượng, tín hiệu và kích thước tải về của bản nhóm cùng hai bản riêng. Bài thử tự chạy Node ở cổng tạm và dùng hai Chromium context với camera và micro giả. Kiểm tra nhận audio/video, giơ tay, chat, đồng ý ghi âm, tải file, chuyển biên bản và chuyển quyền.
- Trước khi triển khai cần đo tải lần lượt 8, 20 và 50 người trên nhiều máy. Theo dõi CPU, băng thông SFU, mất gói, thời gian tham gia và việc nhận tiếng khi chuyển trang. Kiểm tra bản ghi khi người dùng tắt mic, rút đồng ý và mất kết nối.

### Giới hạn và quyền riêng tư

Dùng một tiến trình Node. Trạng thái phòng nằm trong RAM. Liên kết là quyền vào phòng, tên do người dùng tự khai. JWT chỉ được cấp cho một phòng với ID do server tạo. Token có thể được dùng lại trong thời hạn hiệu lực. Quy tắc 50 người ở lớp ứng dụng, cần đặt thêm giới hạn phòng trên LiveKit trước khi mở công khai.

LiveKit xử lý media, chưa có mã hóa đầu cuối. Chỉ thử với nhóm tin cậy. Khi tất cả đồng ý, chủ phòng có thể ghi âm trên trình duyệt. Rút đồng ý hay rời phòng sẽ dừng ghi khi ứng dụng nhận sự kiện. Tải file trước khi đóng tab. Thao tác này không ngăn công cụ ghi riêng.

Chọn thêm chat hoặc nhập biên bản rồi mở trang phân việc để tách và duyệt nhiệm vụ. Chủ phòng có thể chọn thu riêng từng micro trước khi ghi. Mỗi luồng âm thanh được đặt tên theo tài khoản hiển thị và một phần ID. Một micro có thể thu tiếng nhiều người. Khi kết nối lại có thể có nhiều đoạn. Tính năng này tăng tải CPU và bộ nhớ, nên thử với nhóm nhỏ trước.

### Phiên âm tiếng Việt tùy chọn

Trên chính máy dùng trình duyệt của chủ phòng, chạy whisper.cpp với mô hình đa ngôn ngữ đã tải sẵn, ví dụ `whisper-server -m /path/ggml-small.bin --host 127.0.0.1 --port 8080 -l vi`. Chỉ dùng dịch vụ cục bộ tin cậy, có hỗ trợ CORS cho trang họp. Trình duyệt có thể yêu cầu quyền mạng cục bộ hoặc chặn truy cập.

Sau khi dừng ghi, chọn một bản thu tối đa 16 MB và xác nhận phiên âm. Trình duyệt giải mã toàn bộ bản thu trong RAM rồi gửi WAV 16 kHz mono đến /inference trên máy này. Ưu tiên đoạn ngắn. Nếu thiếu bộ nhớ hoặc bị chặn, tải file và chép lời ngoại tuyến. Duyệt lời thoại trước khi thêm vào biên bản. Người nói và người được giao việc có thể khác nhau.

Để chạy nhiều máy cần HTTPS, reverse proxy WebSocket /signal, PUBLIC_ORIGIN đúng origin HTTPS, LIVEKIT_URL dạng wss truy cập được từ cả trình duyệt và Node, khóa riêng trên server và cấu hình cổng media, TURN theo mạng. Không đưa API secret vào trình duyệt hoặc Git.

## Đọc mã nguồn

Xem [sơ đồ luồng xử lý](docs/ARCHITECTURE.md). Giao diện ở `frontend/`, máy chủ ở `backend/`, bài thử ở `tests/`. Chạy các lệnh npm từ thư mục gốc.

## Frontend Next.js

Chạy `npm ci` ở thư mục gốc, sau đó `npm start` với cấu hình LiveKit ở trên. Dùng `npm run build` để tạo giao diện và biên dịch backend mà không cần LiveKit. Next.js xuất trang tĩnh, NestJS phục vụ cả trang web và WebSocket.

- `frontend/src/app/page.tsx` hiển thị trang phân việc ở `/`.
- `frontend/src/app/room/page.tsx` hiển thị phòng ở `/room`. Liên kết `/room.html#...` cũ vẫn dùng được.
- `frontend/src/Lobby.tsx` quản lý tên và lựa chọn thiết bị.
- `frontend/src/meeting.js` và `frontend/src/tasks.js` giữ logic JavaScript hiện có. Chưa chuyển toàn bộ sang TypeScript.

## Backend NestJS

Mã TypeScript ở `backend/src/`. Chạy `npm run build:backend` để kiểm tra kiểu và biên dịch riêng backend. Dùng `npm start` để biên dịch cả giao diện và chạy máy chủ với cấu hình LiveKit ở trên. `GET /health` chỉ xác nhận tiến trình HTTP đang phản hồi. Kiểm tra kết nối LiveKit bằng `npm run test:browser`.

## Tiếp tục dự án trong phiên mới

Đọc [quy tắc](AGENTS.md) và [bàn giao](docs/HANDOFF.md) trước. Khi cần, xem [lộ trình](docs/ROADMAP.md), [quyết định kỹ thuật](docs/DECISIONS.md) hoặc [kiểm thử](docs/TESTING.md).

> Tiếp tục Pin203/metingtask. Đọc AGENTS.md và docs/HANDOFF.md, đối chiếu nhánh hiện tại rồi làm việc ưu tiên đã thống nhất. Giải thích bằng tiếng Việt, chỉ tạo PR, không merge và không truy cập repo khác.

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
