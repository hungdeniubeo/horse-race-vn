# Chỉnh quân cờ 3D

Bàn cờ có 3 mesh WebGL thật. Người chơi chọn riêng kiểu quân trong dropdown
**Quân cờ**, không ảnh hưởng luật hay đồng bộ phòng. Kiểu SVG là hình 2D dự phòng.

## 1. Muốn đổi màu, tăng/giảm kích thước hoặc xoay

Mở [src/model-config.js](../../src/model-config.js).

| Thuộc tính | Ý nghĩa |
|---|---|
| `PIECE_LAYOUT.trackWidth` | Độ rộng quân trên đường chạy, % chiều rộng bàn |
| `PIECE_LAYOUT.yardWidth` | Độ rộng quân trong chuồng |
| `PIECE_LAYOUT.trackArtWidth/Height` | Khung vẽ SVG / mesh trên đường chạy |
| `PIECE_LAYOUT.yardArtWidth/Height` | Khung vẽ trong chuồng |
| `PIECE_LAYOUT.cameraPitch` | Góc camera nhìn xuống, độ |
| `PIECE_LAYOUT.yardYaw` | Góc quay quân khi đứng trong chuồng, radian |
| `MODEL_STYLES.source.scale` | Tỷ lệ mesh mặc định (0.56); tăng 0.60 nếu muốn quân to hơn |
| `MODEL_STYLES.*.profileBias` | Độ ưu tiên góc nghiêng để nhìn rõ dáng ngựa |
| `MODEL_STYLES.*.shadowWidth` | Kích thước bóng dưới đế |
| `HORSE_COLORS` | RGB 0–1 theo thứ tự đỏ, vàng, xanh dương, xanh lá |

Màu của bàn, ô đích, avatar và SVG được định nghĩa trong `src/board.js` (COLORS).
CSS của cả web nằm trong `src/style.css`: phần đầu là palette và biến theme.
Muốn đổi thiết lập nhảy hoặc thời lượng thì mở `src/hop-motion.js`.

## 2. Muốn chỉnh hình dáng thật (đầu, cổ, bờm, đế)

Cài Node.js 20+ và Blender 4.x. Mở Terminal trong thư mục repo.

```bash
npm run model:edit -- source
```

Lệnh tạo một scene Blender có các object riêng, không ghi đè file đã chỉnh.
Mở `assets/model/workbench/source/source_mesh.blend` trong Blender.

- Chọn object trong Outliner: **Source horse profile** (đầu và cổ), **Raised mane**
  (bờm), **Eye relief** (mắt), **Lower round foot**, **Foot collar**, **Neck seat**
  (đế). Dùng Edit Mode để chỉnh vertex hoặc Sculpt Mode để nắn khối.
- Đầu ngựa mặc định là silhouette SVG đùn thành thể tích có bevel; muốn sửa
  công thức tạo gốc, chỉnh danh sách `commands`, độ dày `outline(...,.245,.055,0)`
  hoặc bán kính/cao độ của các `plinth(...)` trong `create_source_mesh.py`.
- Đặt đáy đế ở Z=0, hướng mặt ngựa về +X trong Blender. Giữ tên/nhãn object
  dễ hiểu. Không đưa sàn, đạo cụ hoặc mesh trang trí không thuộc quân cờ vào
  phần được render. Camera và đèn không được xuất.
- Custom Property trên từng object là `part`: 0 = thân, 1 = bờm, 2 = đế,
  3 = mắt. Nếu thêm object mới và không đặt property, nó dùng màu thân (0).
  Blender material chỉ giúp xem trước; màu/độ bóng thật trong game do WebGL
  quyết định. Texture, rig, animation và shader Blender không được xuất.

Lưu Ctrl/Cmd+S rồi chạy:

```bash
npm run model:export -- source
npm run dev
```

Mở http://localhost:5173 và chọn **Mẫu mới · 3D** để xem model mới. Sau khi
kiểm tra, chạy `npm test` và `npm run build`, commit file JS sinh ra.
Vercel tự build như bình thường; không cần cài Blender lên Vercel.

## 3. Ba mẫu, ba file riêng

| Kiểu trên web | Lệnh | File Blender | Runtime |
|---|---|---|---|
| Mẫu mới · 3D | `npm run model:edit -- source` | workbench/source/source_mesh.blend | src/source-mesh.js |
| Truyền thống | `npm run model:edit -- classic` | workbench/classic/classic_mesh.blend | src/classic-mesh.js |
| Nguyên thân | `npm run model:edit -- full` | workbench/full/horse_mesh.blend | src/horse-mesh.js |

Dùng `npm run model:export -- classic` hoặc `full` tương ứng.

Nếu Blender chưa có trong PATH (macOS), dùng:

```bash
BLENDER_PATH="/Applications/Blender.app/Contents/MacOS/Blender" npm run model:edit -- source
BLENDER_PATH="/Applications/Blender.app/Contents/MacOS/Blender" npm run model:export -- source
```

Muốn thay bằng một mẫu 3D do mày tự làm/sở hữu: mở hoặc import model vào
Blender, lưu thành file `.blend` rồi xuất trực tiếp, ví dụ:

```bash
npm run model:export -- source "/duong-dan/ngua-moi.blend"
```

Exporter lấy mesh render-visible, áp dụng modifier, chuyển Blender Z-up
sang tọa độ Y-up, căn giữa và chuẩn hóa kích thước, tam giác hóa, mã hóa
vertices/normals/material-part và indices. Giới hạn cứng là 65.535 vertices
sau tách normals; nên giữ khoảng 2.000–10.000 vertices cho game mobile.
Dùng Decimate nếu quá nặng. File JS của model đang dùng chỉ được thay sau
khi export và kiểm tra hợp lệ; lỗi thì giữ nguyên file cũ.

> Không sửa chuỗi Base64 trực tiếp trong file mesh. Thư mục `workbench/`
> là file Blender cá nhân, được gitignore để tránh đẩy file lớn ngoài ý muốn.
> Giữ lại file .blend của mày để sửa lần sau; nếu muốn lưu chung repo thì
> chọn chủ động cách lưu file nguồn. File mesh JS xuất ra là phần cần commit
> để website nhận model mới.

## 4. Sơ đồ cấu trúc

```
assets/model/create_source_mesh.py  ─→ source_mesh.blend (chỉnh trong Blender)
                                             │
                                 assets/model/export_mesh.py
                                             ↓
                                      src/source-mesh.js
                                             │
src/model-config.js ─→ src/horse-art.js ───────┤
                                             ↓
                       src/webgl.js ──→ bảng 3D
                       src/software3d.js (fallback CPU)
```

`src/engine.js`, `src/rules.js` và `src/board.js` phụ trách luật/toạ độ,
không cần sửa để thay hình dáng quân.
