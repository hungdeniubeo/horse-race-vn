# Chỉnh quân cờ 3D

Bàn cờ chỉ dùng quân truyền thống trong `src/classic-mesh.js`. WebGL và bộ vẽ dự phòng trên CPU cùng dùng hình khối này.

## 1. Muốn đổi màu, tăng/giảm kích thước hoặc xoay

Mở [src/model-config.js](../../src/model-config.js).

| Thuộc tính | Ý nghĩa |
|---|---|
| `PIECE_LAYOUT.trackWidth` | Độ rộng quân trên đường chạy, % chiều rộng bàn |
| `PIECE_LAYOUT.yardWidth` | Độ rộng quân trong chuồng |
| `PIECE_LAYOUT.cameraPitch` | Góc camera nhìn xuống, độ |
| `PIECE_LAYOUT.yardYaw` | Góc quay quân khi đứng trong chuồng, radian |
| `CLASSIC_STYLE.scale` | Tỷ lệ quân trên đường chạy |
| `CLASSIC_STYLE.profileBias` | Độ ưu tiên góc nghiêng để nhìn rõ dáng ngựa |
| `CLASSIC_STYLE.shadowWidth` | Kích thước bóng dưới đế |
| `HORSE_COLORS` | RGB 0–1 theo thứ tự đỏ, vàng, xanh dương, xanh lá |

Màu của bàn, ô đích, avatar và SVG được định nghĩa trong `src/board.js` (COLORS).
CSS của cả web nằm trong `src/style.css`: phần đầu là palette và biến theme.
Muốn đổi thiết lập nhảy hoặc thời lượng thì mở `src/hop-motion.js`.

## 2. Muốn chỉnh hình dáng thật (đầu, cổ, bờm, đế)

Cài Node.js 20+ và Blender 4.x. Mở Terminal trong thư mục repo.

```bash
npm run model:edit -- classic
```

Lệnh tạo một scene Blender có các object riêng, không ghi đè file đã chỉnh.
Mở `assets/model/workbench/classic/classic_mesh.blend` trong Blender.

- Trong Outliner, chỉnh **Classic horse head and neck** (đầu và cổ), **Classic flowing carved mane** (bờm), **Eye relief** (mắt) hoặc **Continuous molded foot** (đế). Hình khối gốc nằm trong `create_classic_mesh.py`.
- Đặt đáy đế ở Z=0, hướng mặt ngựa về +X trong Blender. Giữ tên/nhãn object
  dễ hiểu. Không đưa sàn, đạo cụ hoặc mesh trang trí không thuộc quân cờ vào
  phần được render. Camera và đèn không được xuất.
- Custom Property trên từng object là `part`: 0 = thân, 1 = bờm, 2 = đế,
  3 = mắt. Nếu thêm object mới và không đặt property, nó dùng màu thân (0).
  Blender material chỉ giúp xem trước; màu/độ bóng thật trong game do WebGL
  quyết định. Texture, rig, animation và shader Blender không được xuất.

Lưu Ctrl/Cmd+S rồi chạy:

```bash
npm run model:export -- classic
npm run dev
```

Mở http://localhost:5173 để xem quân mới. Chạy `npm test` và `npm run build` trước khi đưa `src/classic-mesh.js` lên GitHub. Vercel dùng trực tiếp file này.

## 3. Xuất một bản Blender đã chỉnh riêng

Nếu Blender chưa có trong PATH (macOS), dùng:

```bash
BLENDER_PATH="/Applications/Blender.app/Contents/MacOS/Blender" npm run model:edit -- classic
BLENDER_PATH="/Applications/Blender.app/Contents/MacOS/Blender" npm run model:export -- classic
```

Muốn thay bằng một mẫu 3D do mày tự làm/sở hữu: mở hoặc import model vào
Blender, lưu thành file `.blend` rồi xuất trực tiếp, ví dụ:

```bash
npm run model:export -- classic "/duong-dan/ngua-moi.blend"
```

Exporter lấy mesh render-visible, áp dụng modifier, chuyển Blender Z-up
sang tọa độ Y-up, căn giữa và chuẩn hóa kích thước, tam giác hóa, mã hóa
vertices/normals/material-part và indices. Giới hạn cứng là 65.535 vertices
sau tách normals. Để chơi trên điện thoại, nên giữ khoảng 2.000–10.000 vertices.
