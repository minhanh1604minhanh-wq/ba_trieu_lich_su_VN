# Bảo tàng Lịch sử Tương tác — Bà Triệu

Website hồ sơ lịch sử tương tác song ngữ Việt–Anh về **Bà Triệu (Triệu Ẩu / Triệu Thị Trinh)**, được chuyển đổi từ project nền Trưng Trắc và giữ nguyên phong cách hồ sơ giấy cổ, mô hình 3D, màn bụi, thuyết minh, các panel học tập, AI, nhập vai, PDF và analytics.

## Chạy local

Yêu cầu Node.js 22 trở lên.

```bash
npm install
npm run validate
npm start
```

Mở `http://localhost:3000`.

Kiểm tra backend:

```bash
curl http://localhost:3000/health
```

Response mong đợi:

```json
{
  "ok": true,
  "character": "ba-trieu",
  "aiReady": false,
  "analyticsReady": false
}
```

`aiReady` và `analyticsReady` chuyển thành `true` khi các biến môi trường tương ứng đã được cấu hình.

## Environment Variables

Sao chép `.env.example` thành `.env` khi chạy local. Không commit `.env`.

```ini
OPENAI_API_KEY=
OPENAI_TEXT_MODEL=gpt-5-mini
OPENAI_TTS_MODEL=
ANALYTICS_API_URL=https://quan-ly-sigma.vercel.app
ANALYTICS_INGEST_KEY=
PORT=3000
```

- `OPENAI_API_KEY`: khóa OpenAI dùng **chỉ ở backend** cho Tra cứu, Giả định, Nhập vai và TTS.
- `OPENAI_TEXT_MODEL`: model văn bản; mặc định cấu hình là `gpt-5-mini`.
- `OPENAI_TTS_MODEL`: model TTS. Có thể để trống để backend dùng giá trị mặc định của project.
- `ANALYTICS_API_URL`: URL History Analytics Manager. Mặc định `https://quan-ly-sigma.vercel.app`.
- `ANALYTICS_INGEST_KEY`: khóa ingest phải trùng với Manager và chỉ tồn tại trên backend.
- `PORT`: cổng chạy local, mặc định `3000`.

## Deploy GitHub → Vercel

1. Tạo repository GitHub mới và đưa toàn bộ nội dung project lên **thư mục gốc**.
2. Vào Vercel, chọn **Add New → Project** và import repository.
3. Không cần sửa source code hoặc Build Command riêng.
4. Thêm các Environment Variables: `OPENAI_API_KEY`, `OPENAI_TEXT_MODEL`, `OPENAI_TTS_MODEL`, `ANALYTICS_API_URL`, `ANALYTICS_INGEST_KEY`.
5. Deploy, sau đó mở `https://<ten-du-an>.vercel.app/health` để kiểm tra.

## Kiến trúc analytics

```text
Trình duyệt học sinh
        ↓ POST /analytics-event
Backend website Bà Triệu
        ↓ server-to-server + x-analytics-key
History Analytics Manager
        ↓
Supabase
```

Backend gửi event đến:

```text
${ANALYTICS_API_URL}/api/events
```

Browser không nhận `ANALYTICS_INGEST_KEY` và không kết nối trực tiếp Supabase. Nếu Manager tạm lỗi, website học tập và các panel vẫn tiếp tục hoạt động; lỗi analytics chỉ được ghi cảnh báo.

## Endpoint backend

- `GET /health`
- `POST /ask`
- `POST /whatif`
- `POST /roleplay`
- `POST /speak`
- `POST /analytics-event`

## Asset và dữ liệu nhân vật

- Dữ liệu: `public/data/ba-trieu.json`
- Mô hình 3D: `public/assets/ba-trieu.glb`
- Audio Việt: `public/assets/ba-trieu-vi.mp3`
- Audio Anh: `public/assets/ba-trieu-en.mp3`
- PDF library local: `public/vendor/html2pdf.bundle.min.js`
- License PDF library: `public/vendor/html2pdf.bundle.min.js.LICENSE.txt`

## Quy tắc dữ liệu lịch sử

Mọi dữ kiện biên tập nằm trong JSON nhân vật và liên kết tới `sourceIds`. Backend chỉ đưa bộ facts đã biên tập vào prompt AI, lọc mọi source ID ngoài danh sách, và yêu cầu ghi “Chưa đủ nguồn để khẳng định.” khi chứng cứ không đủ.

Nguồn sử dụng trong phiên bản này thuộc các nhóm được phép: **Đại Việt sử ký toàn thư**, **Việt Nam sử lược**, **Nghiên Cứu Lịch Sử**, **Thư viện Quốc gia Việt Nam**, và **Người Kể Sử** ở vai trò bổ trợ. Các chi tiết xuất hiện trong nguồn muộn được gắn nhãn rõ, không trình bày như văn bản đương thời.

## Validator

```bash
npm run validate
```

Validator kiểm tra JSON VI/EN, source IDs, asset GLB/MP3, ID HTML, selector JS, endpoint, roleplay guard, giới hạn lượt và chỉ số, TTS 1.12×, PDF local, analytics server-to-server, hard-code nhân vật cũ, secret và file thừa.
