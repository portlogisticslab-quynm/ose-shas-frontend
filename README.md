# ose-shas-frontend

Giao diện của bản demo **shas.ose.vn**. Đây là công cụ hỗ trợ nghiên cứu và giảng dạy, không phải
simulator huấn luyện được chứng nhận. Căn cứ: ADR-0007 và `docs/demo/` trong repo
`ose-shas-backend`.

| Màn hình | Nội dung | Trạng thái |
|---|---|---|
| M1 Tàu và mô hình | Thông số tàu, lực MMG theo trạng thái | D2.2 |
| M2 Thử điều động | Quay vòng, zigzag, so sánh với [R6] và IMO | D2.3 |
| M3 Hoạt hình | Thân tàu chuyển động theo thời gian; HBA và RTS cùng điều kiện đầu | D2.4 |
| M4 Qua khúc cong | HBA, SMA95, so với RTS OSE-SB40 và PIANC (2014) | D2.5 |
| M5 Kiểm định và giới hạn | G1-4 KVLCC2, kết quả HBA chính thức | D2.6 (phần chính) |

## Chạy khi phát triển

```bash
npm install
npm run dev          # http://localhost:5173, chuyển tiếp /api tới http://localhost:8000
```

API: trong `ose-shas-backend`, chạy `pip install -e ".[api]"` rồi
`uvicorn ose_shas.api.app:app --port 8000`.

## Nguyên tắc

- **Nhãn không viết cứng trong giao diện:** nhãn định vị, nhãn "Đang nghiên cứu" của HBA và nguồn
  dữ liệu đều lấy từ `/api/meta` hoặc từ kết quả API.
- **Biểu đồ:** tự vẽ bằng SVG (`src/components`), không dùng thư viện biểu đồ ngoài.
- **Ngôn ngữ và định dạng số:** giao diện bằng tiếng Việt; số viết theo kiểu Việt Nam (`fmt` trong
  `src/lib/chart.ts`).
- **Phụ thuộc:** chỉ dùng thư viện có giấy phép MIT, BSD hoặc Apache; danh sách trong
  `docs/LICENSE_MATRIX.md`.
