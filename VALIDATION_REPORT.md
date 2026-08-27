# Báo cáo kiểm tra — Bà Triệu

Ngày kiểm tra: 27/08/2026

## Đã kiểm tra tự động

- `node --check public/app.js`: đạt.
- `node --check server.js`: đạt.
- `node --check validate-project.js`: đạt.
- `npm run validate`: đạt **140/140** kiểm tra.
- JSON nhân vật parse được, không phát hiện duplicate key, đủ 8 mục hồ sơ, 8 mốc timeline, 15 facts và sourceIds hợp lệ.
- Không còn hard-code runtime `Trưng Trắc`, `Trung Trac`, `trung-trac`.
- GLB: magic `glTF`, version 2, declared length bằng actual length (71.989.968 byte).
- MP3 VI/EN: header hợp lệ; thời lượng lần lượt khoảng 103,60 giây và 108,41 giây.
- Endpoint, role identity guard, retry/fallback, đúng 3 choices, giới hạn 6 lượt, score ±1 mức, TTS 1.12×, PDF local, analytics backend-only và secret scan đều đạt.

## Đã kiểm tra trình duyệt

Kiểm tra headless tại 1920×1080, 1366×768 và 390×844:

- Form không cho tiếp tục khi thiếu tên.
- Intro → màn bụi → website hoạt động.
- Chuyển VI/EN đúng tên và mapping audio.
- Hồ sơ hiển thị 8 mục; timeline hiển thị 8 mốc.
- Tra cứu hiển thị đúng 4 block, không có `[object Object]`.
- Giả định hiển thị đúng 4 phần bắt buộc.
- Nhập vai: đúng 3 lựa chọn, test `start → choice → choice → new scenario`, lịch sử cũ được xóa.
- Luồng đủ 6 lượt kết thúc đúng, không còn choices, chỉ số chỉ hiển thị nhãn định tính.
- Analytics frontend dùng một session ổn định và gửi `characterId: ba-trieu`.
- Không ghi nhận console error trong luồng kiểm thử.

## PDF thực tế

- Xuất bằng chính `public/vendor/html2pdf.bundle.min.js` từ lịch sử nhập vai 6 lượt.
- Tên file: `Nhap_vai_ba-trieu.pdf`.
- PDF 1.3, khổ A4, 3 trang, dung lượng 977.802 byte.
- Đã render toàn bộ 3 trang thành PNG để kiểm tra trực quan.
- Không cắt trái/phải, không chồng chữ, tiếng Việt đủ dấu, không blank, không `[object Object]`, không JSON hoặc metadata kỹ thuật; block lượt không bị tách bất hợp lý.

## Kiểm tra backend cục bộ

Do môi trường kiểm thử không tải được npm registry, backend được khởi động với lớp dependency test tạm nằm ngoài project để chạy trực tiếp mã `server.js`:

- `GET /health`: HTTP 200, `character: ba-trieu`.
- GLB: HTTP 200, `Content-Type: model/gltf-binary`.
- MP3: HTTP 200, `Content-Type: audio/mpeg`.
- Analytics chưa cấu hình key: HTTP 202, website không bị khóa.
- AI chưa cấu hình key: trả thông báo gián đoạn có kiểm soát.

## Giới hạn môi trường

- `npm install` đã được gọi nhưng không hoàn tất do môi trường không có kết nối npm registry; không phải lỗi dependency được phát hiện trong project.
- Không có `OPENAI_API_KEY`, nên không gọi model/TTS thật.
- Không có `ANALYTICS_INGEST_KEY`, nên không thể xác nhận event đã ghi vào Supabase; luồng frontend → backend và trạng thái HTTP khi chưa cấu hình đã được kiểm tra.
- Trình duyệt kiểm thử chặn tải CDN bên ngoài; model-viewer được thay bằng stub chỉ trong harness ngoài project. File GLB thật, mapping, header, kích thước, scene bounds và MIME backend đã được kiểm tra, nhưng render 3D thực tế trong Chromium của môi trường này chưa được xác nhận trực quan.
