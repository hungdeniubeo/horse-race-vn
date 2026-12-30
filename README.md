# Cờ Cá Ngựa VN
Trò chơi bàn cờ Việt Nam độc lập, viết bằng HTML, CSS, JavaScript modules. Không phụ thuộc vào tài nguyên hoặc dịch vụ của website khác. Ưu tiên chỉnh luật nhà dễ dàng.

## Chạy thử
Yêu cầu Node.js 18+.
```sh
npm run dev
```
Mở http://localhost:5173. Không cần cài thư viện. Chạy test: `npm test`.

## Tính năng bản đầu
- 2–4 người trên cùng thiết bị, phối hợp người và bot (dễ/vừa/khó).
- Hai chế độ: 2 xúc xắc/4 ngựa hoặc 1 xúc xắc/2 ngựa.
- Bàn cờ responsive, chỉ chọn nước đi hợp lệ, lịch sử ván, lưu ván trên trình duyệt.
- Ra quân, chặn đường, đá ngựa, về chuồng, xác định người thắng. Giả định luật về chuồng: đi đúng cửa rồi lần lượt lên bậc với mặt xúc xắc tương ứng.
- Chưa có phòng chơi qua Internet, tài khoản hay server đồng bộ.

## Sửa luật
- `src/rules.js`: preset, điều kiện ra quân, cấu hình chặn/đá, lượt thêm, về chuồng và thắng.
- `src/engine.js`: tính nước đi hợp lệ, lượt, cập nhật trạng thái, bot.
- `src/board.js`: tọa độ bàn và đường đi.
- `src/app.js`: giao diện và tương tác.
- `test/engine.test.js`: kiểm tra hồi quy luật.

Có thể host tĩnh (chẳng hạn GitHub Pages) vì game chạy trên trình duyệt. Ván lưu bằng localStorage trên thiết bị hiện tại.
