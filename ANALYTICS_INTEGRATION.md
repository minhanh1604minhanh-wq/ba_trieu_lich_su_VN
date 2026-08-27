# Analytics Integration

## Luồng dữ liệu

`Browser → POST /analytics-event → backend website → ${ANALYTICS_API_URL}/api/events → Supabase`

## Bảo mật

- `ANALYTICS_INGEST_KEY` chỉ đọc từ `process.env` trong `server.js`.
- Frontend không chứa key, URL Supabase hay service-role key.
- Backend bổ sung metadata nhân vật từ `public/data/ba-trieu.json`: `slug`, `nameVi`, `nameEn`.
- Analytics không được phép làm hỏng chức năng học tập; lỗi Manager trả về 502 ở endpoint analytics riêng và được frontend bỏ qua có kiểm soát.

## Event tối thiểu

`session_start`, `session_end`, `character_open`, `profile_open`, `timeline_view`, `narration_play`, `narration_pause`, `ask_question`, `whatif_question`, `roleplay_start`, `roleplay_new_scenario`, `roleplay_choice`, `roleplay_end`, `language_change`, `pdf_export`.
