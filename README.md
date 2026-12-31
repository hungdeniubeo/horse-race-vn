<p align="center">
  <img src="assets/readme/cover.webp" alt="Giao diện game Cờ Cá Ngựa VN" width="960">
</p>

# Cờ Cá Ngựa VN

Game cờ cá ngựa trên trình duyệt, hỗ trợ chơi offline và online cùng bạn bè. Viết bằng HTML, CSS và JavaScript thuần.

## Tính năng

- Đấu với máy hoặc chơi chung trên một thiết bị.
- Tạo phòng online cho 2–4 người, tham gia bằng link hoặc mã phòng.
- Hai chế độ: 2 xúc xắc / 4 ngựa và 1 xúc xắc / 2 ngựa.
- Quân cờ và xúc xắc 3D, hỗ trợ cả máy tính và điện thoại.

## Luật chơi

![Minh họa bốn bước chơi](assets/readme/rules.svg)

| Điều kiện | 2 xúc xắc / 4 ngựa | 1 xúc xắc / 2 ngựa |
|---|---|---|
| Ra quân và thêm lượt | Tung đôi hoặc 1 và 6 | Tung 1 hoặc 6 |
| Thắng | Đủ bậc 3, 4, 5, 6 | Đủ bậc 5, 6 |

1. **Ra quân:** Tung đúng điều kiện để đưa ngựa ra ô xuất phát.
2. **Di chuyển:** Đi theo kết quả xúc xắc, không nhảy qua quân khác. Với hai xúc xắc, thông thường đi theo tổng hai viên.
3. **Đá ngựa:** Dừng đúng ô đối thủ để đưa quân đó về chuồng. Tung đôi có thể đá hai quân nếu cả hai chặng đều hợp lệ.
4. **Về đích:** Đi đúng số ô đến cửa chuồng, sau đó dùng một mặt xúc xắc để lên bậc cao hơn. Đủ các bậc yêu cầu thì thắng.

**Bảo hiểm ra quân:** Nếu 5 lần tung đầu đều không có nước đi, lần thứ 6 được hỗ trợ ra quân theo điều kiện của game. Chi tiết ở cuối trang.

## Chạy local

Yêu cầu Node.js 20 trở lên.

```sh
git clone https://github.com/hungdeniubeo/horse-race-vn.git
cd horse-race-vn
npm run dev
```

Mở [localhost:5173](http://localhost:5173).

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy game |
| `npm test` | Kiểm tra luật và API |
| `npm run build` | Build thư mục `public` |

## Cách chơi

Chọn chế độ chơi trên trang chủ. Với chế độ online, tạo phòng và gửi link hoặc mã phòng cho bạn bè. Chủ phòng có thể bắt đầu khi có ít nhất 2 người.

Giữ nút tung xúc xắc, thả ra và chọn quân hoặc ô đích hợp lệ. Có thể xem luật trực tiếp trong game.

## Deploy

Import repository vào Vercel, chọn Framework Preset **Other** và kết nối Upstash Redis để sử dụng chế độ online.

Cấu hình biến môi trường `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` (hoặc cặp biến `KV_REST_API_URL` và `KV_REST_API_TOKEN`), sau đó redeploy.

Không có Redis, bản deploy vẫn chơi offline được. Không commit token vào repository.

## Cấu trúc dự án

| Đường dẫn | Nội dung |
|---|---|
| `src/` | Giao diện, luật chơi và game engine |
| `backend/`, `api/` | Phòng chơi online và lưu trữ |
| `assets/model/` | Model 3D và công cụ Blender |
| `test/`, `scripts/` | Kiểm thử và công cụ hỗ trợ |

<details>
<summary>Luật đặc biệt và các tình huống chi tiết</summary>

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

</details>

<details>
<summary>Hướng dẫn phát triển và kiểm thử</summary>

### Kiểm tra chuyển động trong phòng bốn người

Chạy từ thư mục gốc nếu máy đã có Playwright và Chromium. Đặt `CHROMIUM_PATH` nếu muốn dùng bản Chromium cài riêng.

```sh
node scripts/room-motion.cjs
GL=1 node scripts/room-motion.cjs
INSURANCE=1 node scripts/room-motion.cjs
```

Hai lệnh đầu kiểm tra lần lượt chế độ dựng hình bằng CPU và WebGL mô phỏng. Lệnh thứ ba kiểm tra bảo hiểm lượt 6, gồm ra quân đá đối thủ, tung 2 và 3 rồi đi 5 ô đá tiếp. Mỗi lần chạy mở bốn phiên trình duyệt riêng, dùng phòng thử trên máy với xúc xắc cố định. Bài thử đối chiếu quỹ đạo, vị trí khi đáp, thao tác đổi kích thước lúc qua góc và ngựa bị đá về chuồng. Cột `px` đo sai số lúc dừng theo pixel CSS, `maxPathError` đo sai số quỹ đạo theo ô và `p95` là phân vị 95 của thời gian giữa các khung hình lấy mẫu, tính bằng mili giây.

### Chỉnh quân cờ và giao diện

- Sửa theme, màu nền, layout và các nút tại `src/style.css`.
- Sửa kích thước/góc/màu quân tại `src/model-config.js`.
- Sửa hình dạng trong Blender: `npm run model:edit -- classic` → mở scene, chỉnh, lưu → `npm run model:export -- classic`.
- [Hướng dẫn chi tiết cấu trúc model, Blender và export](assets/model/README.md).

### Ghi chú kỹ thuật

- **Đồ họa:** vẽ bằng WebGL, máy không hỗ trợ sẽ dùng bộ vẽ 3D bằng CPU.
- **Online:** đồng bộ qua HTTP (khoảng 1,1 giây khi đang chơi), không dùng WebSocket.
- **Công bằng:** xúc xắc, tự động xử lý lượt trống, bộ đếm bảo hiểm và nước đi hợp lệ đều do server tính. Mỗi viên được gieo độc lập. Có 6 cặp đôi và 2 cặp 1–6 hoặc 6–1 trong 36 kết quả đồng xác suất (22,22%). Lực tung chỉ ảnh hưởng hoạt ảnh. Luật bảo hiểm là điều kiện đặc biệt công khai; không lấy kết quả xúc xắc từ client.
- **Chạy trên máy:** phòng online lưu trong bộ nhớ, tắt server là mất. Muốn dùng Redis, tạo `.env.local` theo `.env.example` rồi chạy `node --env-file=.env.local server.mjs`.

</details>
