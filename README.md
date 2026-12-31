# 🐎 Cờ Cá Ngựa VN

> Cờ cá ngựa chơi ngay trên trình duyệt: đấu với máy hoặc rủ bạn bè chơi online.<br>
> Viết bằng HTML/CSS/JavaScript thuần, không cần cài thư viện. Phiên bản **v0.18.4**.

[Chạy thử](#-chạy-thử) · [Chơi online](#-chơi-online) · [Luật chơi](#-luật-chơi) · [Deploy](#-deploy-vercel) · [Cấu trúc](#-cấu-trúc)

## ✨ Tính năng

- 🤖 Đấu với máy, hoặc nhiều người chơi chung một thiết bị
- 🌐 Phòng online 2–4 người, vào bằng link hoặc mã phòng
- 🔴 Chơi trên máy và tạo phòng đều mặc định màu đỏ. Mỗi người nhìn thấy chuồng của mình ở góc dưới bên phải. Khi phòng có một người, khách tiếp theo được gợi ý màu ở góc đối diện.
- 🐎 Ngựa nhảy từng ô trong 195 ms và quay dần ở khúc cua. Khi không có nước đi, kết quả hiện 1 giây trước khi tung tiếp hoặc 1,25 giây trước khi chuyển lượt.
- 💥 Ô xuất phát có chấm trắng. Ngựa bật lên khi đá, đối thủ xoay trên không, nảy khi đáp xuống chuồng. Cú thứ hai có hiệu ứng và âm thanh riêng. Chọn **Xem luật chơi → Thử ra quân, đá ngựa và lên chuồng** để chơi thử trên bàn riêng, hoặc mở đường dẫn `/?demo=kick`. Cả phòng dùng chung mốc trình diễn theo giờ server (đồng bộ gần đúng theo độ trễ mạng).
- 🎲 Xúc xắc bo tròn xoay 3D trong khay nỉ, giảm tốc và nảy nhẹ trước khi dừng ở một mặt.
- 🐴 Bàn cờ dùng một mẫu ngựa truyền thống với đầu ngựa, cổ cong và đế tròn.

## 🚀 Chạy thử

Cần **Node.js 20+**.

```sh
git clone https://github.com/hungdeniubeo/horse-race-vn.git
cd horse-race-vn
npm run dev
```

Mở http://localhost:5173. Thiết bị khác trong cùng mạng LAN thì mở bằng địa chỉ IP của máy đang chạy.

| Lệnh | Công dụng |
|---|---|
| `npm run dev` | Chạy game trên máy |
| `npm test` | Kiểm tra luật và API |
| `npm run build` | Tạo thư mục `public` để deploy |

### Kiểm tra chuyển động trong phòng bốn người

Chạy từ thư mục gốc nếu máy đã có Playwright và Chromium. Đặt `CHROMIUM_PATH` nếu muốn dùng bản Chromium cài riêng.

```sh
node scripts/room-motion.cjs
GL=1 node scripts/room-motion.cjs
INSURANCE=1 node scripts/room-motion.cjs
```

Hai lệnh đầu kiểm tra lần lượt chế độ dựng hình bằng CPU và WebGL mô phỏng. Lệnh thứ ba kiểm tra bảo hiểm lượt 6, gồm ra quân đá đối thủ, tung 2 và 3 rồi đi 5 ô đá tiếp. Mỗi lần chạy mở bốn phiên trình duyệt riêng, dùng phòng thử trên máy với xúc xắc cố định. Bài thử đối chiếu quỹ đạo, vị trí khi đáp, thao tác đổi kích thước lúc qua góc và ngựa bị đá về chuồng. Cột `px` đo sai số lúc dừng theo pixel CSS, `maxPathError` đo sai số quỹ đạo theo ô và `p95` là phân vị 95 của thời gian giữa các khung hình lấy mẫu, tính bằng mili giây.

## 🎮 Chơi online

1. Bấm **Chơi online**, nhập tên, chọn màu rồi **Tạo phòng online**.
2. Gửi link hoặc mã phòng cho bạn bè.
3. Đủ 2–4 người thì chủ phòng bắt đầu. Người tham gia trước giữ màu đã chọn. Tên có thể đổi trong phòng chờ hoặc khi đang chơi; màu khóa sau khi bắt đầu.
4. Đến lượt: **giữ nút để tung**, thả ra, rồi chọn ngựa đang sáng vàng. Nếu có nhiều đích, bấm vào ô sáng hoặc nút chọn bên dưới bàn cờ.

Lỡ đóng trình duyệt? Mở lại link trên đúng trình duyệt đó để vào tiếp. Phòng hết hạn sau 24 giờ không hoạt động.
Nếu cần thử nhiều người trên cùng trình duyệt, mở trang chủ ở tab mới, nhập mã phòng rồi chọn **Vào bằng người chơi khác trên tab này**. Mỗi tab giữ một phiên riêng.

## 📜 Luật chơi

| | 2 xúc xắc · 4 ngựa | 1 xúc xắc · 2 ngựa |
|---|:---:|:---:|
| Được xuất chuồng khi tung | Đôi hoặc 1 và 6 | 1 hoặc 6 |
| Được tung thêm khi tung | Đôi hoặc 1 và 6 | 1 hoặc 6 |
| Thắng khi ngựa đứng đủ ở bậc | 3, 4, 5, 6 | 5, 6 |

- Thông thường, ngựa đi theo **tổng xúc xắc** trên đường chạy 56 ô gồm cả bốn ô góc sát trung tâm.
- Khi **tung đôi**, chọn một ngựa đi một hoặc cả hai chặng bằng nhau. Nếu đá ở chặng đầu thì phải dừng, trừ khi chặng hai cũng có quân đối thủ để đá. Với đôi 2, chỉ có đối thủ ở +2 thì dừng tại +2. Có đối thủ ở cả +2 và +4 thì được chọn đá một hoặc cả hai. Nếu +2 trống, có thể đi đủ 4 ô khi đường thông. Không chia lượt cho hai ngựa.
- **Không được nhảy qua** ngựa khác, kể cả ngựa của mình.
- Dừng đúng ô đối thủ thì **đá ngựa đó về chuồng** (không được thêm lượt).
- Đến **đúng cửa chuồng** bằng một viên hoặc tổng hai viên. Còn 4 ô thì 4 và 3 dùng viên 4, đôi 2 dùng tổng 4. Dừng tại cửa, chưa leo trong cùng nước.
- Từ cửa, chọn bậc theo **một viên**. Ra 6 và 3 được chọn bậc 3 hoặc 6. Những lần sau, chỉ được chọn mặt cao hơn bậc hiện tại. Đang ở bậc 3 thì đôi 2 không lên được bậc 4. Vẫn áp dụng luật chặn quân.
- Không có nước đi hợp lệ: hệ thống **tự động tung tiếp** nếu đủ điều kiện thêm lượt; nếu không, tự động chuyển sang người kế tiếp.
- **Bảo hiểm ra quân** được tính riêng cho từng người bị kẹt ngay lần tung đầu. Sau 5 lần đầu không có nước đi, lần bấm tung thứ 6 tự đưa ngựa đầu tiên còn trong chuồng ra và đá đối thủ ở ô xuất phát nếu có. Nếu ngựa cùng màu chắn ô này, quyền bảo hiểm được giữ lại. Sau khi ra quân, game gieo xúc xắc ngẫu nhiên đúng một lần để đi ngựa vừa ra. Một đích hợp lệ thì tự đi, hai đích thì người chơi chọn. Nếu bị chặn, chỉ tung lại khi đủ điều kiện thêm lượt, vẫn dùng ngựa vừa ra. Ra quân thành công bằng bất kỳ cách nào sẽ kết thúc bảo hiểm suốt ván, kể cả khi bị đá về chuồng.
- Sau khi tung, ô đích sáng vàng với vòng xoay và mũi tên nhấp nhô. Rê chuột hoặc dùng phím Tab để thấy mũi tên, vòng sáng dưới chân ngựa và đường đi. Nếu có nhiều đích, rê vào từng ô hoặc nút chọn để xem đúng chặng đi. Vòng đỏ có dấu chấm than dưới chân ngựa đối thủ báo nước đá. Có thể bấm thẳng ô đích khi chỉ có một nước đi tới ô đó.

## 📦 Deploy Vercel

1. Import repo vào Vercel, chọn Framework Preset là **Other**, Root Directory là thư mục gốc.
2. Vào **Storage** hoặc **Marketplace**, thêm **Upstash Redis** và kết nối với project.
3. Kiểm tra Environment Variables đã có `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` (hoặc `KV_REST_API_URL` và `KV_REST_API_TOKEN`).
4. **Redeploy**, rồi thử tạo phòng từ hai thiết bị.

> [!WARNING]
> Không đưa token Redis vào Git, HTML hay JavaScript phía trình duyệt.

Thiếu Redis thì bản đã deploy vẫn chơi offline được, chỉ không tạo được phòng online. Gói miễn phí đủ cho nhóm nhỏ, nhưng nên theo dõi quota.

## 🎨 Chỉnh quân cờ và giao diện

- Sửa theme, màu nền, layout và các nút tại `src/style.css`.
- Sửa kích thước/góc/màu quân tại `src/model-config.js`.
- Sửa hình dạng trong Blender: `npm run model:edit -- classic` → mở scene, chỉnh, lưu → `npm run model:export -- classic`.
- [Hướng dẫn chi tiết cấu trúc model, Blender và export](assets/model/README.md).

## 📁 Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `src/rules.js` | Cấu hình luật (muốn chỉnh luật thì sửa ở đây) |
| `src/engine.js` | Logic game, dùng chung cho client và server |
| `src/board.js` | Tọa độ và màu từng đội |
| `src/style.css` | CSS toàn web, theme, board, dialogs, responsive |
| `src/model-config.js` | Kích thước, góc nhìn, màu và tỷ lệ mesh |
| `src/` (còn lại) | Giao diện, đồ họa 3D, hiệu ứng, kết nối online |
| `backend/`, `api/` | Phòng chơi online và lưu trữ |
| `assets/model/` | Script Blender dựng quân ngựa |
| `test/` | Bài kiểm tra |

<details>
<summary><b>🔧 Ghi chú kỹ thuật</b></summary>

- **Đồ họa:** vẽ bằng WebGL, máy không hỗ trợ sẽ dùng bộ vẽ 3D bằng CPU.
- **Online:** đồng bộ qua HTTP (khoảng 1,1 giây khi đang chơi), không dùng WebSocket.
- **Công bằng:** xúc xắc, tự động xử lý lượt trống, bộ đếm bảo hiểm và nước đi hợp lệ đều do server tính. Mỗi viên được gieo độc lập. Có 6 cặp đôi và 2 cặp 1–6 hoặc 6–1 trong 36 kết quả đồng xác suất (22,22%). Lực tung chỉ ảnh hưởng hoạt ảnh. Luật bảo hiểm là điều kiện đặc biệt công khai; không lấy kết quả xúc xắc từ client.
- **Chạy trên máy:** phòng online lưu trong bộ nhớ, tắt server là mất. Muốn dùng Redis, tạo `.env.local` theo `.env.example` rồi chạy `node --env-file=.env.local server.mjs`.

</details>

