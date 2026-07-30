# Requirements — grammar-check (Epic I)

> Status: **APPROVED** by user. AC IDs (AC-046…AC-058) are immutable traceability anchors.

## Locked decisions (Epic I)

- **DI-1 (Cloud consent)**: KHÔNG thêm màn cảnh báo/đồng ý riêng. Grammar gửi text lên cloud giống Translate — giữ nguyên hành vi hiện tại. Consent một-lần là task privacy riêng sau này nếu cần.
- **DI-2 (Áp dụng đề xuất)**: Hỗ trợ **cả hai** — "Áp dụng tất cả" (thay toàn bộ nội dung ô) **và** chấp nhận **từng lỗi** (per-error).
- **DI-3 (Phạm vi)**: Hai nút "Kiểm tra ngữ pháp" riêng cho **ô input** và **ô output**, **độc lập** với luồng Translate.
- **DI-4 (Ngôn ngữ)**: Provider tự xử theo ngôn ngữ của ô; **không hardcode** danh sách.
- **DI-5 (Provider/model)**: Tái dùng selector **provider + model** hiện có trên TranslateView (Epic J); không thêm selector riêng.
- **DI-6 (Mức chi tiết)**: Đích nhắm **có giải thích ngắn** (loại lỗi/lý do theo context+tone) mỗi lỗi — **bắt buộc-cố-gắng**; nếu provider không trả đủ, **fallback** mức tối thiểu (đoạn sai + đề xuất) mà vẫn chạy.

## Context

- Issue: none (tách từ product doc Epic I [BACKLOG] P1 → task-level).
- Process touched: **shared / main / preload / renderer**.
- Trust boundary — mọi việc đặc quyền chạy ở **main** sau IPC validate:
  - Gọi provider check grammar — **network egress**, chỉ tới host trong `ALLOWED_ORIGINS` (`src/main/adapters/providers/origins.ts:7-13`), assert ở main (invariant 7).
  - Dùng API key đã lưu — key **không bao giờ** qua IPC sang renderer (invariant 4); tái dùng rotation/auto-remove D4 (`src/main/services/translate.ts:18-56`).
  - `model` do renderer chọn là **input không tin cậy** — main phải validate `model` thuộc tập enabled của provider trước khi dùng (giống AC-038), chống nhét model lạ vào URL/prompt (invariant 3/7).
- Scaffold tái dùng (TL/Dev re-verify số dòng khi vào plan):
  - Contract IPC + error codes + `Result<T>` + `MAX_TRANSLATE_TEXT`: `src/shared/ipc.ts:7-26`.
  - Provider + context/tone hằng số: `src/shared/providers.ts`.
  - Rotation key D4: `src/main/services/translate.ts:18-56`.
  - Màn dịch (gắn 2 nút + tái dùng selector): `src/renderer/src/views/TranslateView.vue`.
  - Preload surface `window.api`: `src/preload/index.ts:8-14`.
  - Module copy tiếng Việt tập trung: `src/renderer/src/lib/copy.ts`.

## Problem

Người dùng cần kiểm tra ngữ pháp cho cả văn bản nhập vào và bản dịch đầu ra, điều chỉnh theo **ngữ cảnh + văn phong** đang chọn, thấy danh sách lỗi kèm đề xuất sửa và áp dụng nhanh (cả cụm hoặc từng lỗi). Mở rộng tự nhiên trên màn Translate, tái dùng provider/model, rotation key và error envelope hiện hữu — không thêm hạ tầng mới (không `.lingo`, không OCR/audio), giữ ràng buộc no-BE/no-DB và 8 invariant.

## User Stories

- **US-I1**: Là người dùng, tôi muốn bấm "Kiểm tra ngữ pháp" cho ô input để thấy lỗi + đề xuất theo context+tone.
- **US-I2**: Là người dùng, tôi muốn kiểm tra ngữ pháp cho ô output (bản dịch) bằng cùng cơ chế, độc lập.
- **US-I3**: Là người dùng, tôi muốn áp dụng đề xuất — cả cụm một lần, hoặc từng lỗi — để sửa nhanh.
- **US-I4**: Là người dùng, tôi muốn thấy giải thích ngắn cho mỗi lỗi để học được.

## Functional Requirements

- **FR-I1**: Nút "Kiểm tra ngữ pháp" cho **cả ô input và output**, độc lập nút Translate (DI-3).
- **FR-I2**: Check theo **context + tone** đang chọn; kết quả gồm danh sách lỗi (đoạn/vị trí sai) + **đề xuất sửa**, và **giải thích ngắn** mỗi lỗi khi provider trả đủ (DI-6).
- **FR-I3**: Hiển thị lỗi rõ ràng (highlight/list) và cho phép **áp dụng** đề xuất vào đúng ô.
- **FR-I4**: "Áp dụng đề xuất" hỗ trợ **cả hai chế độ** (DI-2): (a) "Áp dụng tất cả" → thay toàn bộ nội dung ô; (b) chấp nhận **từng lỗi** → chỉ cập nhật đoạn tương ứng.
- **FR-I5**: Tái dùng **provider + model** đang chọn trên TranslateView (DI-5); không selector mới.
- **FR-I6**: Ngôn ngữ kiểm tra theo ngôn ngữ của ô (DI-4); không hardcode. Main gửi context+tone+nội dung ô tới provider qua prompt.
- **FR-I7** (IPC contract — BA nêu WHAT, TL chốt tên/kiểu): kênh IPC **mới** (vd `grammar:check`) validate ở main; request `{ text, panel: 'input'|'output', context, tone, provider, model }`; response `Result<GrammarResult>`. Thêm phương thức allowlisted ở preload (`window.api.checkGrammar`). `GrammarResult` gợi ý: `{ correctedText: string; issues: Array<{ segment: string; suggestion: string; explanation?: string; type?: string }> }`. Đặt type ở `src/shared/`.
- **FR-I8**: Tái dùng **rotation/auto-remove key D4**: 401/403/quota vĩnh viễn → xóa key + dùng key kế; 429/5xx → không xóa; hết key → `ALL_KEYS_EXHAUSTED`.
- **FR-I9**: Copy UI grammar bằng **tiếng Việt**, tập trung ở `src/renderer/src/lib/copy.ts`; không hardcode chuỗi/hex.

## Non-Functional Requirements

- **NFR-I1 (Security)**: Đủ 8 invariant cho kênh/luồng mới; không tắt `contextIsolation`/`sandbox`, không expose raw `ipcRenderer`.
- **NFR-I2 (Secret)**: Key không qua IPC/bundle/DOM/log (invariant 4).
- **NFR-I3 (SSRF)**: Outbound chỉ tới host trong `ALLOWED_ORIGINS`, assert ở main; renderer giữ `connect-src 'self'`; không thêm host mới.
- **NFR-I4 (Error envelope)**: Lỗi trả `Result` với **code ổn định mới** (vd `GRAMMAR_CHECK_FAILED`) khai báo tập trung ở `src/shared/ipc.ts`; message generic. Tái dùng `INVALID_INPUT`, `MISSING_API_KEY`, `ALL_KEYS_EXHAUSTED`.
- **NFR-I5 (No dynamic exec / no v-html)**: Không render nội dung provider bằng `v-html`/`innerHTML` (invariant 8).
- **NFR-I6 (Theming/i18n)**: Tailwind token + `useTheme()`; copy tập trung tiếng Việt.
- **NFR-I7 (Single-source constants)**: context/tone vẫn một nguồn ở `src/shared/providers.ts`.

## Acceptance Criteria (immutable từ AC-046)

- **AC-046**: GIVEN có text ở ô **input**, context/tone đang chọn WHEN bấm "Kiểm tra ngữ pháp" (input) THEN renderer gọi `window.api` → main validate → gọi provider với context+tone+ngôn ngữ của ô, trả `Result{ok:true}` gồm `correctedText` + `issues`; UI hiển thị danh sách lỗi. `MANUAL`.
- **AC-047**: GIVEN có text ở ô **output** WHEN bấm "Kiểm tra ngữ pháp" (output) THEN áp dụng cùng cơ chế cho ô output, **độc lập** với input và Translate. `MANUAL`.
- **AC-048**: GIVEN đã có kết quả grammar WHEN bấm "Áp dụng tất cả" THEN toàn bộ nội dung ô được thay bằng `correctedText`.
- **AC-049**: GIVEN kết quả có nhiều `issues` WHEN chấp nhận **một** lỗi THEN chỉ đoạn tương ứng được cập nhật theo `suggestion`, các đoạn khác giữ nguyên.
- **AC-050**: GIVEN provider trả `issues` WHEN hiển thị THEN mỗi lỗi kèm **giải thích ngắn** (DI-6); nếu provider không trả, UI **fallback** hiển thị tối thiểu và vẫn hoạt động. `MANUAL`.
- **AC-051**: GIVEN ô rỗng hoặc vượt `MAX_TRANSLATE_TEXT` WHEN bấm kiểm tra THEN main trả `INVALID_INPUT`, provider **không** được gọi, UI báo lỗi thân thiện.
- **AC-052** (trust boundary): GIVEN grammar dùng provider+model đang chọn WHEN renderer gửi `model` **không thuộc** tập enabled (giả mạo/chứa `../`) THEN main **từ chối** `INVALID_INPUT`; model lạ không dựng vào URL/prompt (nhất quán AC-038).
- **AC-053**: GIVEN key[0] provider active trả **401/403 hoặc quota vĩnh viễn** trong luồng grammar THEN main **xóa key[0]**, dùng key kế, request thành công; **429/5xx KHÔNG xóa**; hết key → `ALL_KEYS_EXHAUSTED`. Unit với adapter giả (+ `MANUAL` key thật).
- **AC-054** (secret): GIVEN mọi luồng grammar WHEN kiểm tra payload IPC / state renderer / log THEN **không nơi nào** chứa API key (invariant 4).
- **AC-055** (SSRF): GIVEN grammar gọi provider WHEN kiểm tra outbound THEN mọi request chỉ tới host trong `ALLOWED_ORIGINS`, assert ở main; renderer giữ `connect-src 'self'`.
- **AC-056** (error): GIVEN provider grammar trả lỗi (mạng/4xx/5xx/body sai định dạng) WHEN check THEN main trả `Result{ok:false}` với code ổn định mới, message generic; UI báo lỗi thân thiện; không lộ stack/path/secret.
- **AC-057** (no v-html): GIVEN `issues`/giải thích từ provider WHEN render THEN không dùng `v-html`/`innerHTML` (invariant 8).
- **AC-058** (UI tiếng Việt): GIVEN khu vực grammar trên màn Translate WHEN hiển thị THEN toàn bộ copy bằng **tiếng Việt** qua `copy.ts`; không hardcode chuỗi/hex; giữ `useTheme()`.

## Out of scope

- Consent/redaction dữ liệu cloud (DI-1 → task privacy riêng).
- Grammar cho tài liệu/ảnh/meeting (Epic C/B/D).
- Auto-check khi gõ (real-time) — chỉ check khi bấm nút.
- Tinh chỉnh tham số model, ước lượng token/cost.
- Selector provider/model riêng cho grammar.

## Open questions

- Không còn open question chặn. Tên kênh IPC + tên error code + shape `GrammarResult` cụ thể do **TL** chốt trong `plan.md`.

## Testability

- `MANUAL` (cần provider thật): AC-046, AC-047, AC-050, và phần key-thật của AC-053.
- Unit/integration: AC-048, AC-049, AC-051, AC-052, AC-054, AC-055, AC-056, AC-057, AC-058.
