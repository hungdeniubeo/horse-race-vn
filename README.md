# Cờ Cá Ngựa VN · v0.4.1
Game cờ cá ngựa độc lập chạy trên trình duyệt. HTML/CSS/JavaScript, không cần thư viện bên ngoài.

## Chạy thử
Yêu cầu Node.js 20+.
```sh
npm run dev
```
Mở http://localhost:5173. Không cần cài dependency. Chạy `npm test` để kiểm tra luật và API; `npm run build` tạo thư mục public dùng để deploy.

Khi chạy local, phòng chơi ở bộ nhớ máy chủ (mất khi restart). Nếu thử nhiều người từ thiết bị khác trong cùng LAN, mở bằng địa chỉ IP LAN của máy chạy server; mỗi người dùng trình duyệt/profile riêng.

## Chơi online
1. Bấm **Chơi online** → nhập tên và chọn màu → **Tạo phòng online**.
2. Sao chép link phòng và gửi bạn bè. Người nhận mở link, nhập tên, chọn màu còn trống rồi vào phòng.
3. Phòng có 2–4 người; chỉ chủ phòng được bắt đầu. Tên/màu đổi trong phòng chờ. Trùng màu bị server từ chối.
4. Khi đến lượt, giữ nút **Giữ để tung**, thả để tung; lực ảnh hưởng hoạt ảnh, không ảnh hưởng kết quả.
5. Token tham gia riêng lưu trên trình duyệt để tải lại trang và vào lại bằng link. Một phòng hết hạn sau 24 giờ không có thao tác thay đổi. Người chơi đang trong ván có thể rời trình duyệt rồi vào lại; không tự động thay người rời bằng bot.

Chế độ máy/đấu bot cũ vẫn dùng được. Online hiện hỗ trợ người chơi thật; đồng bộ định kỳ qua HTTP (1.1s khi đang chơi, chậm hơn ở phòng chờ/tab ẩn), không phải WebSocket. Xúc xắc và các nước hợp lệ được server tính; server dùng kiểm tra phiên bản khi cập nhật, tránh hai người chiếm cùng một màu hoặc thao tác trùng lượt. Âm thanh và xúc xắc 3D là tài nguyên tự tạo, không lấy file từ website khác. Ngựa nhảy từng ô trên đúng đường đi, xuất chuồng bằng một cú nhảy, va chạm rồi quân bị đá bay về đúng bãi. Mỗi bước di chuyển và lần đá có hiệu ứng riêng; online nhận cùng dữ liệu hoạt ảnh từ server, không thay đổi luật chơi.

## Hình ảnh quân ngựa
Tượng ngựa được dựng nguyên thân từ mesh 3D tự tạo bằng Blender (không sử dụng tài nguyên của game khác). Bốn màu được render thành sprite WebP nền trong suốt để chạy nhẹ trên trình duyệt, không cần WebGL; hình ảnh của quân cờ, ô chọn màu, avatar và bản sao di chuyển đều dùng cùng bộ sprite. 
- Nguồn dựng hình: `assets/model/create_horse.py` (Blender 4.x).
- Bộ sprite đóng gói: `src/horse-art.js`.
- Có thể render lại bằng `blender -b -P assets/model/create_horse.py -- /tmp/horse-model`, sau đó `python assets/model/pack_art.py /tmp/horse-model` (cần Pillow).

## Deploy Vercel + Upstash
- Vercel project: import repo `hungdeniubeo/horse-race-vn` từ GitHub.
- Framework Preset: Other. Root Directory: root repo. File `vercel.json` thiết lập build `npm run build` và output `public`; không cần cấu hình framework.
- Trong dashboard Vercel, mở Storage hoặc Marketplace → chọn Upstash Redis → tạo hoặc liên kết database phù hợp → kết nối với project này.
- Kiểm tra Vercel Project Settings → Environment Variables có cả `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` (hoặc tên tương đương `KV_REST_API_URL` và `KV_REST_API_TOKEN`). Chọn Production; thêm Preview nếu muốn test preview. Không đưa các giá trị này vào Git, HTML hoặc JavaScript phía trình duyệt.
- Redeploy (cần deployment mới để nhận env). Mở domain Vercel và thử tạo phòng từ hai thiết bị. Nếu thiếu Redis, game offline vẫn chạy nhưng tạo phòng sẽ báo chưa cấu hình.
- Vercel serverless dùng Upstash để lưu trạng thái phòng xuyên nhiều instance. Với nhóm nhỏ, có thể bắt đầu bằng gói miễn phí và theo dõi quota; polling tạo request kể cả lúc chưa có nước đi.

Có thể chạy bằng Redis khi dev với `node --env-file=.env.local server.mjs`. Copy tên biến từ `.env.example`; chỉ thêm giá trị ở file môi trường riêng.

## Luật / phát triển
- `src/rules.js`: preset và cấu hình luật.
- `src/engine.js`: logic game dùng chung client/server; **tung đôi hoặc 1–6 vẫn được tung thêm, kể cả không có nước đi hợp lệ**.
- `src/board.js`: tọa độ bàn cờ.
- `src/app.js`, `src/dice.js`, `src/effects.js`, `src/online.js`: giao diện, xúc xắc, hiệu ứng, API client.
- `backend/rooms.js`: quy tắc phòng, xác thực lượt chơi và xử lý state có kiểm tra phiên bản.
- `backend/store.js`: MemoryStore cho dev; Upstash Redis REST + cập nhật nguyên tử cho production.
- `api/room.js`: API Vercel.
- `test/`: bài kiểm tra luật, room, authorization, cạnh tranh màu và capture events.
