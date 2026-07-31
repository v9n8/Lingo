# Requirements — product-requirements (v9n8Lingo Product Scope)

> STATUS: **FINALIZED — decisions locked (D1–D7).** Tài liệu ở mức product (nhiều epic). Toàn bộ Open questions đã được user trả lời và ghi ở mục `Locked decisions`. AC-ID từ đây là **immutable traceability anchor** — không đổi số. Giao hàng theo phase; mỗi epic P0 tách thành một `tasks/<slug>/` riêng để TL thiết kế.
>
> **MVP (P0) = Epic A/E/F (dịch text tĩnh + context + tone) + Epic G (quản lý API key đa provider).** ✅ Đã ship + merged `master`, cùng increment **Epic J + L** (chọn/đồng bộ model + UI tiếng Việt). **Epic I** (grammar-check) đã **merged `master`** (PR #2, commit `2372e03`; docs `bffe7db`). **INFRA `.lingo`** (nền lưu trữ local) đã **DONE** — task `local-storage-lingo` (AC-059…AC-065; commits `70146d5`/`f47b0dd`/`241f235`/`10faec3`), CR APPROVED. **Epic C** (dịch tài liệu) đã **IMPLEMENTED — CR APPROVED, pending merge** — task `document-translation` (AC-066…AC-075; branch `feature/document-translation`, 8 commits `d03ef00`…`9377ba3`; QA 7 PASS/3 MANUAL, CR APPROVED); chưa merge `master`. **Epic B** (dịch ảnh) đã **IMPLEMENTED — merged `master`** — task `image-translation` (AC-076…AC-083; commits `f0fe8e8`…`4de3627`), gộp vào `master` qua PR #5 (merge `3493673`); AC-077 MANUAL cần key thật + màn hình. **Epic H** (dịch ngoài app) đã **IMPLEMENTED v1 (clipboard adapter) — merged `master`** — task `translate-outside-app` (AC-084…AC-089; commits `b83f9d6`…`fb87b51`); native adapter (auto-Cmd+C + quyền Accessibility + clipboard restore) là **follow-up [BACKLOG]**; AC-084/085 MANUAL macOS. **Epic D** (dịch meeting) đã **IMPLEMENTED Part 1 (non-STT) — merged `master`** — task `meeting-translation` (AC-090…AC-100; commits `60f2f3e`…`4c180fe`); **Part 2 (STT-live) [BACKLOG P2 — GATED]** sau probe key + security audit WS-in-main. Các **IDEA-*** vẫn **[BACKLOG]**.

## Locked decisions (chốt bởi user — thay thế Assumptions/Open questions)
- **D1 (Phân kỳ)**: MVP = **P0** gồm Epic **A/E/F** (dịch text tĩnh + context IT/general + tone lịch sự/xin lỗi/cảm ơn) và Epic **G** (quản lý key đa provider). Các epic còn lại giữ trong doc dưới nhãn `[BACKLOG]` P1/P2, mở rộng dần.
- **D2 (OS)**: **macOS-first** — target duy nhất cho MVP. Các epic phụ thuộc OS (D meeting audio, H dịch ngoài app) là macOS-first, Windows/Linux backlog.
- **D3 (Media nặng)**: STT (meeting), OCR (ảnh), hiểu tài liệu dùng **API cloud của chính provider** (Gemini/OpenAI multimodal + speech). Không nhúng lib offline nặng; giữ ràng buộc no-BE/no-DB. (Parse cấu trúc `.docx/.pdf` để trích text vẫn có thể dùng lib local trước khi gửi provider.)
- **D4 (Key hết hiệu lực → auto-remove)**: **Chỉ** auto-xóa key khi **401/403** hoặc **quota vĩnh viễn (không phục hồi)**. **429 (rate limit) và 5xx KHÔNG xóa** — chỉ retry/chuyển tạm sang key kế. Xem AC-007 (xóa) vs AC-008 (không xóa).
- **D5 (Shortcut dịch ngoài app)**: **Global shortcut cấu hình được trong Settings** (người dùng tự đặt, gợi ý mặc định `Ctrl+Shift+T`) + đọc **clipboard selection**. KHÔNG dùng phím `Shift` đơn lẻ. [BACKLOG P1]
- **D6 (Audio meeting)**: dùng **`getDisplayMedia`** (chia sẻ tab/cửa sổ để lấy audio), không bắt system loopback toàn cục. [BACKLOG P1/P2]
- **D7 (Vị trí `.lingo`)**: đặt dưới **`app.getPath('userData')`** (chuẩn Electron — an toàn, không cần quyền ghi Desktop, đồng nhất với `config.json` hiện có ở `src/main/config/paths.ts:5-7`). Bỏ tham chiếu project mẫu `awog`. Mọi path resolve + confine trong **main** (invariant 5), renderer không cung cấp path.
- **D8 (Consent gửi cloud — resolve OQ-9)**: Có **màn/hộp thoại đồng ý một-lần** rằng nội dung (text/ảnh/audio/tài liệu) sẽ gửi lên cloud provider, kèm **toggle bật/tắt trong Settings**. Cờ consent là **field non-secret trong `config.json`** (không phải secret, không lẫn với key — `ConfigShape` `src/main/config/key-store.ts:21-28`), đọc file cũ không lỗi (legacy-safe). **NFR-9 nâng từ "cân nhắc" thành requirement**, áp dụng cross-cutting cho **mọi feature gửi cloud** (ngay từ MVP text). Task đầu tiên hiện thực: Epic C (`tasks/document-translation/requirements.md` FR-C5, AC-070/AC-071).
- **D9 (IDEA scope — resolve OQ-11)**: **adopt IDEA-1** (TTS/phát âm qua Web Speech API ở **renderer**, không secret/host/IPC mới) như **add-on cross-cutting** (không gắn một epic); **IDEA-2** (glossary bảo vệ keyword) **gộp vào Epic C** (FR-C3, AC-068/AC-069, `tasks/document-translation/requirements.md`). **IDEA-3/4/5/6/7 giữ backlog** (chưa scope).
- **D10 (Định dạng tài liệu Epic C — resolve OQ-5 phần document)**: Epic C **staged** — **`.txt`/`.md` trước**; **`.docx` và `.pdf` (text-based)** là **follow-up staged** cùng contract; **PDF scan/OCR ngoài scope Epic C → Epic B** (ảnh). Chi tiết `tasks/document-translation/requirements.md` FR-C1, OQ-C1.
- **D11 (Ngưỡng latency subtitle meeting — resolve OQ-10)**: mục tiêu **< 2s p50** cho phụ đề meeting real-time; là acceptance của **Epic D** [BACKLOG P2], verify **MANUAL** (cần audio + provider thật).

## Context
- Issue: none (product-level analysis từ request trực tiếp của user).
- Process(es) touched: **main / preload / renderer / shared** (toàn bộ).
- Trust boundary — mọi việc đặc quyền chạy trong **main** sau IPC đã validate:
  - Gọi AI provider (Gemini / Claude / OpenAI) — network egress, chỉ tới host allowlisted (invariant 7).
  - Đọc/ghi file: config API key + thư mục `.lingo` (session, report) — path confinement (invariant 5).
  - Đọc API key từ config — secret không bao giờ qua IPC sang renderer (invariant 4).
  - Bắt âm thanh hệ thống / STT cho meeting — nguồn media do main điều phối.
  - Global shortcut / dịch ngoài app — đăng ký ở main.
- Scaffold hiện có (cite verbatim, để không dựng lại từ trí nhớ):
  - IPC channels: `translate:run`, `settings:get`, `settings:add-key`, `settings:remove-key`, `settings:set-active-provider`, `settings:sync-models`, `settings:set-model-enabled`, `settings:set-default-model`, `settings:set-defaults`, `grammar:check` — `src/shared/ipc.ts:7-18`.
  - Error codes (9): `INVALID_INPUT | MISSING_API_KEY | TRANSLATE_FAILED | CONFIG_WRITE_FAILED | INVALID_PROVIDER | ALL_KEYS_EXHAUSTED | PROVIDER_UNAVAILABLE | MODEL_SYNC_FAILED | GRAMMAR_CHECK_FAILED` — `src/shared/ipc.ts:20-30`.
  - Envelope `Result<T> = {ok:true;data:T} | {ok:false;error:IpcError}` — `src/shared/ipc.ts:37-38`.
  - `MAX_TRANSLATE_TEXT = 5000` — `src/shared/ipc.ts:40`.
  - Preload surface (allowlist `window.api`): `translate / getSettings / addKey / removeKey / setActiveProvider / syncModels / setModelEnabled / setDefaultModel / setDefaults / checkGrammar` — `src/preload/index.ts:8-22`; kiểu `Api` — `src/shared/ipc.ts:124-135`.
  - API key model hiện tại: **đa provider** — `providers: Record<Provider, string[]>` cùng sibling maps `models`/`defaultModel` trong `<userData>/config.json` (`ConfigShape` — `src/main/config/key-store.ts:21-28`); `SettingsData` là **metadata-only** (không mang key value) — `src/shared/ipc.ts:112-117`; đường dẫn config — `src/main/config/paths.ts:5-8`.
  - `safeJoin()` path-confinement helper — `src/main/config/paths.ts:56-63` — nay **đã dùng** qua `resolveLingoPath` (`src/main/config/paths.ts:39-49`).
  - Provider adapters thực (không còn placeholder): Gemini/Claude/OpenAI + host allowlist + prompt builder — `src/main/adapters/providers/` (`gemini.ts`, `claude.ts`, `openai.ts`, `origins.ts`, `types.ts`, `prompt.ts`).
  - Routes hiện có: `/` → TranslateView, `/settings` → SettingsView — `src/renderer/src/router/index.ts:7-10`.
  - Không có SDK dịch, không có thư viện audio/STT/OCR, không có DB — `package.json`.

## Problem
Người dùng cần một công cụ dịch đa năng, local-first, hoạt động xuyên suốt luồng làm việc: dịch nhanh text/ảnh/tài liệu, dịch meeting online real-time có phân biệt người nói và xem lại được, dịch ngay cả khi đang ở app khác, cùng kiểm tra ngữ pháp — tất cả điều chỉnh được theo **ngữ cảnh** (IT, thông thường…) và **văn phong** (lịch sự, xin lỗi, cảm ơn…). App phải giữ nguyên ràng buộc kiến trúc: không backend, không database; chỉ file local (`config.json` + thư mục `.lingo`). Scaffold hiện tại mới đáp ứng dịch text tĩnh cơ bản với một API key duy nhất và một provider placeholder.

## Epics & priority (chốt)
| Epic | Nội dung | Ưu tiên | Trạng thái |
|---|---|---|---|
| A | Dịch text tĩnh (detect/chỉ định nguồn, đích mặc định `vi`, chọn context + tone) | **P0 — MVP** | ✅ DONE (merged `master`) |
| E | Ngữ cảnh dịch (IT, thông thường=default, …) | **P0 — MVP** (chung với A) | ✅ DONE (merged `master`) |
| F | Văn phong dịch (lịch sự, xin lỗi, cảm ơn, …) | **P0 — MVP** (chung với A) | ✅ DONE (merged `master`) |
| G | Quản lý API key đa provider (array key/provider, dùng key đầu, auto-remove khi 401/403/quota vĩnh viễn) | **P0 — MVP** | ✅ DONE (merged `master`) |
| J | Chọn & đồng bộ model theo provider + default context/tone/provider/model | P0 increment | ✅ DONE (merged `master`, commit `abe7788`) |
| L | UI copy tiếng Việt (đổi convention) | P0 (kèm J) | ✅ DONE (merged `master`) |
| I | Kiểm tra ngữ pháp (input + output, theo context + tone) | P1 | ✅ DONE (merged `master`, PR #2 `2372e03`) — task `grammar-check` (AC-046…058); 4 AC MANUAL còn cần key thật |
| C | Dịch tài liệu (giữ format, bảo vệ keyword) | P1 | ✅ IMPLEMENTED (CR APPROVED, branch `feature/document-translation`, pending merge) — task `document-translation` (AC-066…075); `.txt`/`.md` stage đầu (D10), 2 AC MANUAL cần key thật |
| B | Dịch ảnh (multi-upload, xử lý tuần tự, overlay + tooltip gốc) | P1 | ✅ DONE (merged `master`) — task `image-translation` (AC-076…083); AC-077 MANUAL cần key thật |
| H | Dịch ngoài app (global shortcut cấu hình được + selection, macOS-first) | P1 | ✅ DONE v1 (merged `master`) — task `translate-outside-app` (AC-084…089); clipboard adapter; native adapter (auto-Cmd+C) follow-up [BACKLOG] |
| INFRA | Thư mục `.lingo` dưới `userData`, lưu session/report dạng file | P1 (nền cho D) | ✅ DONE — task `local-storage-lingo` (AC-059…065), CR APPROVED |
| D | Dịch meeting real-time (getDisplayMedia, live, diarization, session, report, macOS-first) | P2 | 🔵 Part 1 (non-STT) DONE (merged `master`) — task `meeting-translation` (AC-090…100); Part 2 STT-live [BACKLOG P2 — GATED] |

## Assumptions còn lại (không thuộc D1–D7, giữ mặc định — TL xác nhận khi vào từng epic backlog)
- **A5**: Xuất report meeting P1 là **Markdown**; PDF/DOCX để sau. [BACKLOG]
- **A6**: Định dạng tài liệu hỗ trợ: `.txt`, `.md`, `.docx`, `.pdf` (đọc text-based; PDF scan cần OCR — coi như ảnh). [BACKLOG]
- **A9**: "Phân biệt người nói" (diarization) là **best-effort**: gán nhãn Speaker 1/2/… theo khả năng provider hoặc heuristic; không cam kết độ chính xác định danh. [BACKLOG]
- **A10**: Không có DB — session/report/lịch sử lưu dưới dạng **file JSON/Markdown trong `.lingo`** (dưới `userData`, theo D7), do main đọc/ghi với path confinement. [BACKLOG]

> Các giả định A1–A4, A7, A8 trước đây đã được chốt thành **D1–D7** ở mục Locked decisions.

## User Stories
- US-1: Là người dùng, tôi muốn dán/nhập text và nhận bản dịch (tự phát hiện hoặc chỉ định ngôn ngữ nguồn, đích mặc định tiếng Việt) để dịch nhanh.
- US-2: Là người dùng, tôi muốn chọn **ngữ cảnh** (IT/thông thường) và **văn phong** (lịch sự/xin lỗi/cảm ơn) để bản dịch đúng sắc thái.
- US-3: Là người dùng, tôi muốn khai báo nhiều API key cho từng provider (Gemini/Claude/OpenAI) và hệ thống tự xoay key khi một key hết hiệu lực, để không gián đoạn.
- US-4: Là người dùng, tôi muốn kiểm tra ngữ pháp cho cả input và output (theo context + tone) và thấy đề xuất sửa.
- US-5: Là người dùng, tôi muốn dịch tài liệu mà vẫn giữ format và không dịch nhầm keyword kỹ thuật.
- US-6: Là người dùng, tôi muốn upload nhiều ảnh, xem bản dịch overlay ngay trên ảnh, hover để thấy text gốc.
- US-7: Là người dùng, tôi muốn bôi đen text ở app khác rồi dịch nhanh bằng shortcut mà không rời việc.
- US-8: Là người dùng, tôi muốn bật chế độ dịch meeting real-time, thấy phụ đề dịch trực tiếp có phân biệt người nói.
- US-9: Là người dùng, tôi muốn mỗi meeting là một session (rename/pin), có tổng hợp nội dung và xuất report theo ngôn ngữ chọn để xem lại.

## Functional Requirements

### Epic A/E/F — Static text translation + context + tone (P0)
- FR-A1: Renderer cho chọn ngôn ngữ **nguồn** gồm `auto` (detect) hoặc một mã trong danh sách; mặc định `auto`.
- FR-A2: Ngôn ngữ **đích** mặc định là `vi` (Vietnamese); người dùng đổi được.
- FR-A3: Người dùng chọn **context** (mặc định `general`, có `it`, mở rộng được) và **tone** (mặc định `neutral`, có `polite`, `apology`, `thanks`, mở rộng được). Context/tone áp cho cả A, B, C, D, I.
- FR-A4: Main gửi context + tone tới provider (qua prompt) và trả bản dịch; nguồn `auto` phải kèm ngôn ngữ đã phát hiện trong kết quả.
- FR-E1: Danh sách context là hằng số tập trung (`src/shared/`), không hardcode rải rác — thêm context mới ở một chỗ.
- FR-F1: Danh sách tone tập trung tương tự.

### Epic G — Multi-provider API key management (P0)
- FR-G1: Config lưu **mỗi provider một mảng key**: `{ gemini: string[], claude: string[], openai: string[] }` trong file local (kế thừa `<userData>/config.json` hoặc file trong `.lingo` — TL chốt).
- FR-G2: Người dùng chọn provider đang active; hệ thống dùng **key đầu tiên** của provider đó.
- FR-G3: Khi một key được xác định **hết hiệu lực** (D4: 401/403 hoặc quota vĩnh viễn), main **xóa key đó khỏi mảng** và tự dùng key kế tiếp; lỗi tạm thời (429/5xx) **không** xóa key. Nếu hết key → lỗi có code riêng (new, TL đặt tên, vd `ALL_KEYS_EXHAUSTED`).
- FR-G4: Renderer chỉ thấy **metadata** (provider, số lượng key, có/không key, có thể mask 4 ký tự cuối) — **không bao giờ nhận giá trị key** (mở rộng model `SettingsData { hasApiKey }` hiện tại — `src/shared/ipc.ts:41-43`).
- FR-G5: Thêm/xóa key và đổi provider active đều qua IPC validate ở main (mở rộng `settings:set-api-key` hiện tại — `src/main/ipc/settings.ts:6-15`).
- FR-G6: Provider adapter placeholder hiện tại (`src/main/adapters/translate-api.ts:9`) được thay bằng adapter thực cho từng provider; mỗi provider có host allowlisted riêng trong `connect-src` CSP và `ALLOWED_ORIGINS`.

### Epic I — Grammar check (P1) — ✅ DONE (merged `master`, task `grammar-check`)
> Tách thành `tasks/grammar-check/` với requirements cấp-task (AC-046…AC-058) + plan + break-task + review (CR APPROVED). **Merged `master`** (PR #2 `2372e03`); 4 AC MANUAL cần key thật (`pnpm dev`).
- FR-I1: Có nút "Check grammar" áp cho **cả ô input và ô output** của màn dịch tĩnh. ✅
- FR-I2: Kiểm tra theo **context + tone** đang chọn; kết quả gồm danh sách lỗi (vị trí/đoạn sai) + **đề xuất sửa** (kèm giải thích ngắn best-effort). ✅
- FR-I3: Hiển thị lỗi rõ ràng (highlight/list) và cho phép áp dụng đề xuất vào ô tương ứng (áp-dụng-tất-cả + từng-lỗi). ✅

### Epic C — Document translation (P1) — ✅ IMPLEMENTED (CR APPROVED, pending merge — task `document-translation`)
> Tách thành `tasks/document-translation/` với requirements cấp-task (AC-066…AC-075) + plan (OQ-C1/C2/C3=A, Clarifying Q1=(a)) + break-task + test-checklist + review (CR APPROVED). Branch `feature/document-translation`, **chưa merge `master`**. Stage đầu **`.txt`/`.md`** (D10); `.docx`/`.pdf` là follow-up cùng contract. 2 AC MANUAL (AC-066/068) cần key thật.
- FR-C1: Người dùng chọn 1 file tài liệu (`.txt/.md` stage đầu — D10; `.docx/.pdf` text-based follow-up); main đọc file (path do main chọn qua `dialog.showOpenDialog`, ánh xạ qua opaque token — renderer không cấp path). ✅
- FR-C2: Bản dịch **giữ nguyên cấu trúc/format** ở mức khả thi (đoạn, heading, danh sách…) — chunk paragraph-packed + rejoin giữ separator. ✅
- FR-C3: **Không dịch** các keyword bảo vệ (glossary/thuật ngữ) để giữ ngữ cảnh; danh sách keyword bảo vệ suy ra từ context (vd IT) và/hoặc user tự khai, assemble **server-side ở main**. ✅ (glossary lưu `.lingo/glossary.json`)
- FR-C4: Cho phép tải file kết quả về (đường dẫn do main quản lý qua `dialog.showSaveDialog`, hoặc ghi trong `.lingo`). ✅

### Epic B — Image translation (P1) — ✅ DONE (merged `master`, task `image-translation`)
> Tách thành `tasks/image-translation/` với requirements cấp-task (AC-076…AC-083) + plan + break-task. Multimodal (OCR + dịch 1-call) qua host provider đã allowlisted — **không thêm host**; bytes qua IPC (`Uint8Array`), main không ghi ảnh ra đĩa. AC-077 MANUAL (cần key thật + màn hình).
- FR-B1: Người dùng **upload nhiều ảnh cùng lúc**; hệ thống xử lý **tuần tự**, phản hồi từng ảnh khi xong (không chặn cả lô). ✅
- FR-B2: Với mỗi ảnh, main OCR + dịch, trả về các vùng text (bbox + text gốc + text dịch). ✅ (bbox normalized `0..1`, nullable → fallback list khi provider không trả toạ độ)
- FR-B3: Renderer **overlay text dịch trực tiếp lên ảnh** đúng vị trí; **hover vào vùng dịch hiện tooltip text gốc**. ✅ (overlay khi có bbox, list-row khi null; render plain-text, không `v-html`)
- FR-B4: Trạng thái từng ảnh hiển thị (đang xử lý / xong / lỗi) độc lập. ✅

### Epic H — Translate outside the app (P1, macOS-first) — ✅ DONE v1 (merged `master`, task `translate-outside-app`)
> Tách thành `tasks/translate-outside-app/` với requirements cấp-task (AC-084…AC-089) + plan + break-task. Thiết kế **`SelectionSource` port**; v1 = **clipboard adapter** (user tự Cmd+C rồi bấm shortcut) — pure Electron, không cần quyền Accessibility. Popup là window frameless riêng, preload chuyên biệt chỉ lộ `popupApi` (không có `window.api`). AC-084/085 MANUAL macOS.
- FR-H1: Khi app đang chạy (kể cả ở background), một **global shortcut cấu hình được** (D5, mặc định gợi ý `Ctrl+Shift+T`) kích hoạt dịch nhanh nội dung đang bôi đen (qua clipboard selection). ✅ (v1: user tự copy; auto-synthesize Cmd+C → native adapter follow-up)
- FR-H2: Kết quả dịch hiện ở popup/overlay nhẹ, dùng context + tone + cặp ngôn ngữ hiện hành. ✅ (popup near-cursor; langs persist trong `config.json`)
- FR-H3: Shortcut đăng ký/gỡ ở main; cấu hình được trong Settings. ✅ (`globalShortcut` + validate accelerator; `will-quit` → `unregisterAll`)

### Epic D — Real-time meeting translation (P2) — 🔵 Part 1 (non-STT) DONE (merged `master`, task `meeting-translation`)
> Tách thành `tasks/meeting-translation/` với requirements cấp-task (AC-090…AC-100) + plan. **Split 2 phần:** Part 1 (session/report/export/consent/path-confine) đã ship; **Part 2 (STT-live) [GATED]** sau 3 điều kiện (key có streaming-STT + probe pass + security audit WS-in-main). FR-D1/D2 thuộc Part 2 gated.
- FR-D1: Người dùng bật "Meeting mode"; app thu audio (A4: `getDisplayMedia` tab/cửa sổ) và **dịch real-time**, hiển thị phụ đề trực tiếp. ⏳ **Part 2 GATED** (STT-live).
- FR-D2: Phụ đề **phân biệt người nói** (best-effort, gán nhãn Speaker N — A9). ⏳ **Part 2 GATED**.
- FR-D3: Toàn bộ nội dung được **tổng hợp** thành transcript + summary chạy dần. ✅ Part 1 (summary tổng hợp khi kết thúc session; running-summary live là Part 2).
- FR-D4: Mỗi meeting là một **session**: rename, pin, xem lại; lưu file trong `.lingo`. ✅ Part 1 (`.lingo/meetings/<id>.json`).
- FR-D5: Khi kết thúc, tạo **report** cho phép **chọn ngôn ngữ export**; xuất ra file (A5: Markdown P0). ✅ Part 1.
- FR-D6: Session/report lưu và đọc lại từ `.lingo` qua main (path confinement). ✅ Part 1 (`resolveLingoPath`/`safeJoin`).

### INFRA — Local storage `.lingo` (P1, nền tảng cho D) — ✅ DONE (task `local-storage-lingo`)
> Tách thành `tasks/local-storage-lingo/` với requirements cấp-task (AC-059…AC-065) + plan (D1-A/D2-A/D3-A) + break-task + test-checklist + review (CR APPROVED). Slice **main-only**: root `.lingo` + `resolveLingoPath` confine (safeJoin + realpath symlink guard) + read/write JSON confine. Chưa có IPC/preload/renderer (defer sang consumer đầu tiên C/D).
- FR-N1: App tạo/khởi tạo thư mục **`.lingo`** dưới **`app.getPath('userData')`** (D7) để lưu session, report, và các artefact khác. ✅ (`ensureLingoRoot()` chạy trong `app.whenReady`)
- FR-N2: Mọi truy cập file trong `.lingo` chạy ở main, **confine bằng `safeJoin`** (`src/main/config/paths.ts:14-21`); renderer không tự đặt path tuyệt đối hay dùng `..`. ✅ (`resolveLingoPath` + realpath guard, reject `..`/absolute/symlink escape)

## Non-Functional Requirements
- NFR-1 (Security): Tất cả 8 invariant trong `security.md` giữ nguyên cho mọi window/IPC mới. Không tắt `contextIsolation`/`sandbox`, không expose raw `ipcRenderer`.
- NFR-2 (Secret): Không API key nào (mọi provider) qua IPC sang renderer, không vào bundle/DOM/log (invariant 4).
- NFR-3 (SSRF): Outbound chỉ tới host allowlisted của từng provider; `connect-src` CSP cập nhật đúng danh sách host thực (invariant 7). Không fetch URL do renderer cung cấp.
- NFR-4 (Path): Mọi path fs từ renderer bị confine (invariant 5); từ chối `..`/absolute.
- NFR-5 (Error envelope): Mọi IPC trả `Result<T>`; lỗi có `code` ổn định, message generic, không lộ stack/đường dẫn/secret. Codes mới (OCR/STT/DOC/keys) phải khai báo tập trung ở `src/shared/ipc.ts` (hiện có 4 code — `:12-16`).
- NFR-6 (No DB): Không thêm database/server. Chỉ file local (`config.json`, `.lingo`).
- NFR-7 (Theming): UI dùng Tailwind token + `useTheme()`; không hardcode hex.
- NFR-8 (No dynamic exec / no v-html): Không render HTML không tin cậy từ API/OCR; overlay ảnh và report render an toàn (invariant 8).
- NFR-9 (Privacy): Text/audio/ảnh gửi lên cloud provider là dữ liệu nhạy cảm — không log nội dung đầy đủ; cân nhắc cảnh báo người dùng dữ liệu rời máy (liên quan Open questions).
- NFR-10 (Perf): Dịch ảnh xử lý tuần tự phải stream kết quả từng ảnh (FR-B1); meeting real-time cần độ trễ phụ đề ở mức "gần thời gian thực" — ngưỡng cụ thể cần chốt (Open questions).

## Acceptance Criteria

> **MVP P0 = AC-001 … AC-010** (Epic A/E/F + Epic G). **AC-011 … AC-030 là [BACKLOG] P1/P2** — viết đủ rõ để mở rộng dần, chưa nghiệm thu ở MVP.

### Epic A/E/F — MVP P0
- AC-001: GIVEN người dùng nhập text và để nguồn = `auto`, đích = `vi` WHEN bấm Translate THEN renderer gọi `window.api` → main validate input, gọi provider, trả `{ ok:true }` kèm bản dịch **và ngôn ngữ đã phát hiện**, và kết quả hiển thị ở panel đích.
- AC-002: GIVEN người dùng chọn context=`it`, tone=`polite` WHEN dịch một câu THEN yêu cầu gửi provider mang đúng context+tone (xác minh ở main/service test), và kết quả phản ánh sắc thái đó. `MANUAL` (cần provider thật).
- AC-003: GIVEN input rỗng hoặc vượt `MAX_TRANSLATE_TEXT` (`src/shared/ipc.ts:26`) WHEN gọi translate THEN main trả `INVALID_INPUT` và UI báo lỗi thân thiện; provider không được gọi.
- AC-004: GIVEN danh sách context/tone WHEN thêm một giá trị mới THEN chỉ cần sửa một hằng số tập trung ở `src/shared/`, không phải sửa nhiều component (verify bằng code review + test import).

### Epic G — MVP P0
- AC-005: GIVEN người dùng thêm 2 key cho `gemini` WHEN lưu THEN main ghi vào config dạng mảng và renderer chỉ nhận metadata (số key + provider active), **không nhận giá trị key**.
- AC-006: GIVEN provider active=`gemini` với key[0] hợp lệ WHEN dịch THEN main dùng **key[0]** (verify qua service test với adapter giả).
- AC-007: GIVEN key[0] trả **401/403 hoặc quota vĩnh viễn** (D4) WHEN dịch THEN main **xóa key[0]** khỏi mảng, tự dùng key[1], và request thành công. `MANUAL`/unit với adapter giả.
- AC-008: GIVEN key[0] trả lỗi **tạm thời (429 rate-limit / 5xx)** (D4) WHEN dịch THEN main **KHÔNG xóa key** (chỉ retry/chuyển tạm theo thiết kế), key vẫn còn trong mảng sau đó.
- AC-009: GIVEN provider active đã hết sạch key WHEN dịch THEN main trả code exhausted (new) và UI hướng dẫn thêm key; không có key nào lộ ra renderer.
- AC-010: GIVEN bất kỳ luồng nào ở trên WHEN kiểm tra payload IPC/renderer/log THEN không nơi nào chứa giá trị API key (invariant 4).

### Epic I — 🔵 IMPLEMENTED (P1)
> Chi tiết cấp-task ở `tasks/grammar-check/requirements.md` (AC-046…AC-058). AC-011…013 dưới đây là AC product gốc, được thoả bởi task grammar-check.
- AC-011: GIVEN có text ở ô input WHEN bấm "Check grammar" THEN main kiểm tra theo context+tone và trả danh sách lỗi + đề xuất; UI hiển thị được. `MANUAL` (provider thật). → thoả bởi **AC-046** (task).
- AC-012: GIVEN có bản dịch ở ô output WHEN bấm "Check grammar" trên output THEN áp dụng cùng cơ chế cho ô output. → thoả bởi **AC-047** (task).
- AC-013: GIVEN có đề xuất sửa WHEN người dùng chấp nhận THEN nội dung ô tương ứng được cập nhật theo đề xuất. → thoả bởi **AC-048/AC-049** (áp-dụng-tất-cả + từng-lỗi).

### Epic C — ✅ IMPLEMENTED (P1, CR APPROVED, pending merge)
> Chi tiết cấp-task ở `tasks/document-translation/requirements.md` (AC-066…AC-075). AC-014…016 dưới đây là AC product gốc, được thoả bởi task `document-translation` (stage đầu `.txt`/`.md`; `.docx` là follow-up cùng contract theo D10).
- AC-014: GIVEN người dùng chọn một tài liệu WHEN dịch tài liệu THEN main đọc file (path main-owned qua token/dialog), trả bản dịch **giữ cấu trúc đoạn/heading/list** ở mức khả thi. `MANUAL`. → thoả bởi **AC-066** (task; `.txt`/`.md` stage đầu, `.docx` follow-up).
- AC-015: GIVEN context=`it` với glossary keyword WHEN dịch tài liệu THEN các keyword bảo vệ **không bị dịch**. → thoả bởi **AC-068** (task; `MANUAL` — provider-dependent).
- AC-016: GIVEN path tài liệu do renderer cung cấp có `..`/absolute escape WHEN main xử lý THEN bị từ chối (token model + `resolveLingoPath`/`safeJoin`), trả `INVALID_INPUT`. → thoả bởi **AC-072** (task).

### Epic B — ✅ IMPLEMENTED (P1, merged `master`)
> Chi tiết cấp-task ở `tasks/image-translation/requirements.md` (AC-076…AC-083). AC-017…020 dưới đây là AC product gốc, được thoả bởi task `image-translation`.
- AC-017: GIVEN người dùng upload 3 ảnh WHEN chạy dịch ảnh THEN hệ thống xử lý **tuần tự** và **hiển thị kết quả từng ảnh ngay khi ảnh đó xong** (không chờ cả lô). → thoả bởi **AC-076** (task).
- AC-018: GIVEN một ảnh đã dịch xong WHEN hover vào vùng text dịch THEN tooltip hiện **text gốc** tương ứng vùng đó. → thoả bởi **AC-078** (task; overlay khi có bbox, list-row khi null).
- AC-019: GIVEN OCR/dịch trả về text WHEN render overlay THEN không dùng `v-html`/`innerHTML` với nội dung đó (invariant 8). → thoả bởi **AC-079** (task).
- AC-020: GIVEN một ảnh lỗi khi xử lý WHEN các ảnh khác vẫn chạy THEN ảnh lỗi hiển thị trạng thái lỗi riêng, không làm hỏng cả lô. → thoả bởi **AC-080** (task).

### Epic H — ✅ IMPLEMENTED v1 (P1, macOS-first, merged `master`)
> Chi tiết cấp-task ở `tasks/translate-outside-app/requirements.md` (AC-084…AC-089). AC-021…022 dưới đây là AC product gốc, được thoả bởi task `translate-outside-app` (v1 clipboard adapter; auto-synthesize Cmd+C là native-adapter follow-up).
- AC-021: GIVEN app đang chạy nền và người dùng bôi đen text ở app khác WHEN bấm global shortcut đã cấu hình (D5) THEN app dịch nội dung selection (qua clipboard) và hiển thị kết quả popup. → thoả bởi **AC-084** (task; v1 = user tự Cmd+C rồi bấm shortcut, `MANUAL` macOS) + **AC-085** (clipboard rỗng → `NO_SELECTION`).
- AC-022: GIVEN Settings cho đổi shortcut WHEN người dùng đặt tổ hợp mới THEN shortcut cũ được gỡ và tổ hợp mới đăng ký ở main. → thoả bởi **AC-086** (task; accelerator hợp lệ → reregister+persist, không hợp lệ/đã bị chiếm → `INVALID_INPUT`, giữ binding cũ).

### Epic D — 🔵 Part 1 IMPLEMENTED (P2, macOS-first, merged `master`) / Part 2 STT [GATED]
> Chi tiết cấp-task ở `tasks/meeting-translation/requirements.md` (AC-090…AC-100). AC-023…028 dưới đây là AC product gốc; Part 1 thoả AC-025…028 (session/report/path-confine), **AC-023/024 thuộc Part 2 STT-live còn GATED**.
- AC-023: GIVEN người dùng bật Meeting mode và chia sẻ nguồn audio qua `getDisplayMedia` (D6) WHEN có người nói THEN phụ đề dịch hiện gần thời gian thực. `MANUAL`. → ⏳ **Part 2 GATED** (AC-090 task).
- AC-024: GIVEN nhiều người nói WHEN hiển thị transcript THEN các dòng được gán nhãn người nói khác nhau (best-effort — A9). `MANUAL`. → ⏳ **Part 2 GATED** (AC-091 task).
- AC-025: GIVEN một meeting đang chạy WHEN kết thúc THEN tạo được session lưu trong `.lingo` với transcript + summary. → thoả bởi **AC-093** (task, Part 1).
- AC-026: GIVEN một session WHEN người dùng rename hoặc pin THEN thay đổi được lưu và phản ánh khi mở lại. → thoả bởi **AC-094** (task, Part 1).
- AC-027: GIVEN một session đã kết thúc WHEN người dùng export report và chọn ngôn ngữ đích THEN file report (Markdown, A5) được ghi vào `.lingo` bằng ngôn ngữ đã chọn. → thoả bởi **AC-095** (task, Part 1).
- AC-028: GIVEN mọi thao tác đọc/ghi session/report WHEN main thực hiện THEN path confine trong `.lingo`, renderer không đặt được path tùy ý. → thoả bởi **AC-096** (task, Part 1).

### INFRA — ✅ DONE (P1)
> Chi tiết cấp-task ở `tasks/local-storage-lingo/requirements.md` (AC-059…AC-065). AC-029 dưới đây là AC product gốc, được thoả bởi task `local-storage-lingo`.
- AC-029: GIVEN app khởi động lần đầu WHEN chưa có `.lingo` THEN main tạo thư mục và app hoạt động bình thường (first-run không lỗi). → thoả bởi **AC-059** (task); confine + symlink guard bổ sung ở **AC-061/AC-062**.
- AC-030: GIVEN toàn bộ tính năng dùng network (áp dụng **ngay từ MVP** — Epic G gọi provider thật) WHEN chạy THEN mọi outbound request **chỉ tới host trong `ALLOWED_ORIGINS`, được assert trong main** (invariant 7); không có host lạ. Vì mọi network đi qua Node `fetch` ở main (không bị CSP renderer chi phối), renderer giữ `connect-src 'self'` — **không** thêm host provider vào CSP renderer (thêm vào sẽ làm yếu trust boundary). Xem diễn giải chốt ở `plan.md` §8 Q5.

## Out of scope
- Backend server và database (ràng buộc kiến trúc — chỉ file local).
- Persist lịch sử dịch tĩnh dài hạn/đồng bộ đám mây (trừ session meeting trong `.lingo`).
- Tài khoản người dùng, đăng nhập, phân quyền.
- Dịch offline hoàn toàn (không mạng) cho A3 (media dùng cloud) — trừ khi user đổi Assumption.
- Cross-platform Windows/Linux ở P0 (A2) — backlog.
- Độ chính xác diarization ở mức định danh người thật (A9 chỉ best-effort).
- Đảm bảo giữ 100% format tài liệu phức tạp (bảng lồng, layout DTP) — chỉ "ở mức khả thi".

## Additional ideas / recommendations (BA đóng góp — chưa scope, chờ user chọn)
- **IDEA-1 (Text-to-speech / phát âm)**: App định vị "language learning" nhưng scaffold không có TTS. Thêm nút phát âm bản gốc/bản dịch giúp học rất nhiều — có thể dùng Web Speech API (renderer) để không cần secret.
- **IDEA-2 (Glossary tái sử dụng)**: Cho người dùng lưu danh sách keyword-bảo-vệ + bản dịch ưa thích trong `.lingo`, dùng chung cho A/B/C/D — mở rộng tự nhiên của FR-C3.
- **IDEA-3 (Token/cost meter)**: Hiển thị ước lượng token/cost mỗi request theo provider — hữu ích khi xoay nhiều key.
- **IDEA-4 (Redaction trước khi gửi cloud)**: Cảnh báo/che thông tin nhạy cảm (email, số thẻ) trước khi gửi lên provider — củng cố NFR-9.
- **IDEA-5 (Streaming translation)**: Stream kết quả dịch/khi transcribe để giảm cảm giác trễ (đặc biệt Epic D và text dài).
- **IDEA-6 (History nhẹ dạng file)**: Lưu vài bản dịch gần đây trong `.lingo` để tra lại — không cần DB, đúng ràng buộc.
- **IDEA-7 (Keyboard-first UX)**: Shortcut in-app cho swap ngôn ngữ, copy kết quả, check grammar — hợp với người dịch nhiều.

## Open questions — đã chốt / còn lại
Đã chốt: OQ-1→**D1**, OQ-2→**D2**, OQ-3→**D3**, OQ-4→**D6**, OQ-6→**D5**, OQ-7→**D4**, OQ-8→**D7**, OQ-9→**D8**, OQ-11→**D9**, OQ-10→**D11**.

Đã chốt một phần: OQ-5 → **D10** (phần **định dạng tài liệu Epic C**: `.txt`/`.md` trước, `.docx`/`.pdf` follow-up, PDF-scan/OCR → Epic B). Phần còn lại của OQ-5 (định dạng **export report** meeting) vẫn mở, thuộc Epic D [BACKLOG P2] — xem A5.

Còn lại (chỉ ảnh hưởng epic [BACKLOG], TL/user chốt khi vào epic tương ứng — **không chặn MVP**):
- ✅ OQ-5 (→A5,A6): **RESOLVED phần document → D10**; phần export-report meeting còn lại [BACKLOG D].
- ✅ OQ-9 (→NFR-9): **RESOLVED → D8** (consent một-lần + toggle Settings; NFR-9 nâng thành requirement, cross-cutting mọi feature cloud; task đầu tiên hiện thực = Epic C).
- ✅ OQ-10 (→NFR-10): **RESOLVED → D11** (mục tiêu < 2s p50 subtitle meeting; acceptance Epic D, verify MANUAL). [BACKLOG D]
- ✅ OQ-11: **RESOLVED → D9** (IDEA-1 TTS = add-on cross-cutting; IDEA-2 glossary gộp Epic C; IDEA-3/4/5/6/7 giữ backlog).

## Approval gate
- ✅ User đã trả lời các Open questions cốt lõi → chốt thành **D1–D7**.
- ✅ Phân kỳ chốt: **MVP P0 = Epic A/E/F + G (AC-001…AC-010)**; phần còn lại [BACKLOG] P1/P2.
- ✅ Mọi AC testable (một số meeting/OCR/doc/grammar là `MANUAL` — cần provider thật).
- **Bước tiếp theo**: user duyệt lần cuối bản FINALIZED này → tách `tasks/<slug>/` cho từng epic P0 để bàn giao TL (`/tl`). HARD-GATE: chưa bàn giao TL cho tới khi user "duyệt".

---

# Change Request — 2026-07-29 — Epic J (chọn & đồng bộ model) + UI tiếng Việt

> STATUS: **✅ DONE — merged `master`** (commit `abe7788`, task `model-selection-sync`). Increment mở rộng **Epic A/E/F + G**. Dãy AC-ID **immutable** AC-031…AC-045 đã nghiệm thu (trừ mục `MANUAL` cần key thật). Giữ ràng buộc no-BE/no-DB và 8 invariant. OQ-12…OQ-19 đã chốt.
>
> **Epic J = P0 increment hiện tại** (user yêu cầu làm ngay), gồm: quản lý/đồng bộ model theo provider ở Settings, chọn provider + model ở TranslateView, và default context/tone/provider/model cấu hình được. Kèm thay đổi **convention UI → tiếng Việt** (OQ-12).

## Context (bổ sung)
- Process(es) touched: **shared / main / preload / renderer** (toàn bộ).
- Trust boundary mới — **liệt kê/đồng bộ model của provider chạy ở main**, sau IPC đã validate:
  - Gọi endpoint **list-models** của provider bằng key đã lưu — **network egress**, chỉ tới host trong `ALLOWED_ORIGINS` (`src/main/adapters/providers/origins.ts:7-13`). **Cả 3 host (gemini/claude/openai) đã allowlisted sẵn → không cần thêm host/CSP mới.**
  - **Key không bao giờ qua IPC** (invariant 4): main dùng key để gọi list-models; renderer chỉ nhận **metadata model (id + label)** — dữ liệu an toàn.
  - **`model` do renderer chọn là input không tin cậy**: hiện Gemini nhét model vào **URL path** (`src/main/adapters/providers/gemini.ts:11` — `/v1beta/models/${MODEL}:generateContent`). Main **phải validate** `model` thuộc tập model đã-sync/enabled của provider trước khi dựng URL (chống path/endpoint injection, invariant 3/7).
- Scaffold hiện có liên quan CR này (cite verbatim, không dựng lại từ trí nhớ):
  - **Model đang HARDCODE 1 id/adapter**: `gemini-flash-latest` — `src/main/adapters/providers/gemini.ts:10-11`; `claude-opus-4-8` — `src/main/adapters/providers/claude.ts:10`; `gpt-4o-mini` — `src/main/adapters/providers/openai.ts:10`. CR này biến model thành **user-configurable**.
  - `TranslateRequest { text, from, to, context, tone }` — `src/shared/ipc.ts:35-41` (**chưa có `model`/`provider`**).
  - `SettingsData { activeProvider, providers }` — `src/shared/ipc.ts:69-72` (**chưa có model/default**).
  - Channels + `Api` surface hiện tại — `src/shared/ipc.ts:7-13`, `:79-85`, `src/preload/index.ts:8-14` (chưa có kênh list/sync model).
  - Config lưu `{ activeProvider, providers: Record<Provider,string[]> }` — `src/main/config/key-store.ts:12-15` (**chưa lưu** enabled-models/default-model/default-context/default-tone).
  - `DEFAULT_CONTEXT`/`DEFAULT_TONE` là **hằng số compile-time** dùng trực tiếp làm giá trị khởi tạo — `src/shared/providers.ts:32,48`, `src/renderer/src/views/TranslateView.vue:11`. CR này thay bằng **default do user cấu hình, persist trong config**.
  - SettingsView hiện chỉ có selector active-provider + quản lý key — `src/renderer/src/views/SettingsView.vue:34-101` (chưa có UI model).
  - Rotation/auto-remove key (D4) — `src/main/services/translate.ts:18-56` (dùng lại cho luồng sync khi provider có nhiều key — xem OQ-16).
  - `connect-src 'self'` renderer + SSRF qua `ALLOWED_ORIGINS` ở main (AC-030 / plan §8 Q5) — giữ nguyên.

## Problem (bổ sung)
Model dịch đang bị **cứng** trong từng adapter, nên (a) người dùng không đổi được model theo nhu cầu chất-lượng/chi-phí, (b) khi provider đổi/deprecate model id, app phải sửa code. Người dùng cần: ở **Settings** đồng bộ danh sách model khả dụng của mỗi provider, bật/tắt model muốn dùng, và đặt **mặc định** (provider, model, context, tone); ở **màn dịch** chọn nhanh provider + model cho từng lần dịch. Đồng thời UI cần **tiếng Việt** (thay đổi convention hiện default English) để phù hợp người dùng chính.

## Epics & priority (bổ sung)
| Epic | Nội dung | Ưu tiên |
|---|---|---|
| J | Chọn & đồng bộ model theo provider (sync list, enable/disable, default model), default context/tone/provider dùng cho TranslateView; TranslateView chọn provider + model | **P0 — increment hiện tại** |
| L (cross-cutting) | UI copy tiếng Việt (đổi convention) | **P0** (kèm J) — chờ OQ-12 |

## User Stories (bổ sung)
- US-10: Là người dùng, tôi muốn ở Settings bấm "Đồng bộ model" cho từng provider để lấy danh sách model khả dụng (đã lọc về model dịch/sinh văn bản) và bật/tắt model tôi muốn dùng.
- US-11: Là người dùng, tôi muốn đặt **provider mặc định**, **model mặc định** (theo provider), **context mặc định** và **tone mặc định** để màn dịch mở ra đúng lựa chọn quen thuộc.
- US-12: Là người dùng, tôi muốn ngay tại màn dịch chọn nhanh provider và model cho từng lần dịch mà không phải vào Settings.
- US-13: Là người dùng, tôi muốn toàn bộ giao diện hiển thị bằng tiếng Việt.

## Functional Requirements (bổ sung)

### Epic J — Model selection & sync (P0)
- FR-J1: Ở Settings, **mỗi provider** có nút **"Đồng bộ model"**. Khi bấm, **main** gọi endpoint list-models của provider (bằng key đã lưu của provider đó), **lọc về các model hỗ trợ sinh văn bản/dịch** ("satisfying models" — định nghĩa lọc theo provider, OQ-14), và trả về renderer **metadata model** (`id` + `label` hiển thị). Key không rời main.
- FR-J2: Mỗi model có **toggle enable/disable**, lưu **per-provider** trong config. **Chỉ model `enabled`** mới xuất hiện làm lựa chọn ở TranslateView.
- FR-J3: Settings có selector **"model mặc định"** cho mỗi provider, chọn trong tập model `enabled` của provider đó (per-provider — OQ-15).
- FR-J4: Settings có selector **default context** + **default tone**; đây là **giá trị khởi tạo** của TranslateView (thay việc dùng trực tiếp hằng số `DEFAULT_CONTEXT`/`DEFAULT_TONE` — `src/renderer/src/views/TranslateView.vue:11`). Hằng số cũ vẫn là fallback khi user chưa đặt.
- FR-J5: **Default provider** (kế thừa `activeProvider` — `src/shared/ipc.ts:69-72`) là provider khởi tạo ở TranslateView.
- FR-J6: TranslateView có thêm **2 selector**: chọn **provider** và chọn **model**. Giá trị mặc định lấy từ Settings (default provider + default model của provider đó). **Đổi provider** ở TranslateView **cập nhật lại danh sách model** theo provider đã chọn.
- FR-J7: `TranslateRequest` mang thêm **`model`** (và **`provider`** cho từng lần dịch — OQ-18). Adapter dùng **model do người dùng chọn** thay cho hằng số `MODEL` hardcode (`gemini.ts:10`, `claude.ts:10`, `openai.ts:10`).
- FR-J8: **Kênh IPC mới** (TL chốt tên/kiểu, ví dụ `settings:sync-models`, `settings:set-model-enabled`, `settings:set-default-model`, `settings:set-defaults`): tất cả **validate ở main**. Config json (`src/main/config/key-store.ts:12-15`) **mở rộng** lưu, per-provider: danh sách `{ modelId, enabled }` + `defaultModel`; và toàn cục `defaultContext`, `defaultTone`. Renderer chỉ nhận **metadata**, không nhận key.
- FR-J9: Main **validate** `model` (ở cả translate và set-default) **thuộc tập model đã-sync/enabled** của provider trước khi sử dụng; từ chối giá trị lạ (chống nhét model tùy ý vào URL/prompt).
- FR-J10: **Phạm vi sync theo provider** (OQ-13): dùng chung một interface list-models cho cả 3 provider; **chỉ Gemini được verify với key thật**, Claude/OpenAI là best-effort (`MANUAL`).

### UI language (P0, cross-cutting)
- FR-L1: UI copy các màn **Settings** và **Translate** hiển thị **tiếng Việt**. Không hardcode chuỗi rải rác trái `language-conventions.md`; tập trung chuỗi (module hằng số hoặc i18n catalog theo OQ-12). Đây là **thay đổi convention** (trước default English) — cần user chốt (OQ-12).

## Non-Functional Requirements (bổ sung)
- NFR-11 (SSRF — sync): Mọi outbound của list-models **chỉ tới host trong `ALLOWED_ORIGINS`** (`src/main/adapters/providers/origins.ts:7-13`), assert ở main; renderer giữ `connect-src 'self'`. Không thêm host mới (3 host đã allowlisted).
- NFR-12 (Secret — sync): Key dùng để gọi list-models **không qua IPC**, không vào bundle/DOM/log (invariant 4). Model metadata (id/label) là dữ liệu an toàn.
- NFR-13 (Error envelope — sync): Lỗi list-models trả `Result` với **code ổn định mới** (TL đặt, ví dụ `MODEL_SYNC_FAILED`) khai báo tập trung ở `src/shared/ipc.ts:16-23`; message generic, không lộ stack/path/secret.
- NFR-14 (Back-compat config): Config cũ (thiếu field model/default) đọc được, thiếu field → mặc định an toàn (first-run không lỗi), theo cách `readConfig()` hiện xử lý legacy (`src/main/config/key-store.ts:38-55`).

## Acceptance Criteria (bổ sung — tiếp tục dãy immutable từ AC-031)

> **Epic J + UI = AC-031 … AC-045.** Các AC quality-liên-quan-provider-thật là `MANUAL`.

- AC-031: GIVEN provider `gemini` đã có ≥1 key WHEN người dùng bấm "Đồng bộ model" ở Settings THEN **main** gọi endpoint list-models của Gemini (host trong `ALLOWED_ORIGINS`) bằng key đã lưu, lọc về model hỗ trợ sinh văn bản, và renderer nhận **danh sách model (id + label)** — key không rời main. `MANUAL` (cần key thật).
- AC-032: GIVEN provider được sync **chưa có key nào** WHEN bấm "Đồng bộ model" THEN main trả code `MISSING_API_KEY` (không gọi network) và UI hướng dẫn thêm key trước.
- AC-033: GIVEN đã có danh sách model của một provider WHEN người dùng bật/tắt toggle một model THEN trạng thái `enabled` được lưu vào config qua IPC đã validate ở main, và **chỉ model `enabled`** xuất hiện ở selector model của TranslateView.
- AC-034: GIVEN các model `enabled` của một provider WHEN người dùng chọn "model mặc định" ở Settings THEN lựa chọn được lưu **per-provider** và trở thành **giá trị khởi tạo model** của TranslateView cho provider đó.
- AC-035: GIVEN người dùng đặt default context + default tone ở Settings WHEN mở lại TranslateView THEN 2 selector context/tone khởi tạo đúng giá trị đã lưu (thay cho `DEFAULT_CONTEXT`/`DEFAULT_TONE` cứng — `TranslateView.vue:11`).
- AC-036: GIVEN TranslateView WHEN mở màn THEN có selector **provider** + selector **model**; provider khởi tạo = default provider, model khởi tạo = default model của provider đó; **đổi provider** thì danh sách model được nạp lại theo provider mới.
- AC-037: GIVEN người dùng chọn provider=X, model=Y rồi bấm Translate THEN request IPC mang `provider=X, model=Y`; main **validate Y thuộc tập model enabled của X** rồi gọi adapter X với model Y (không dùng hằng số hardcode `gemini.ts:10`/`claude.ts:10`/`openai.ts:10`). `MANUAL` cho chất lượng.
- AC-038 (trust boundary): GIVEN renderer gửi `model` **không thuộc** tập enabled của provider (giả mạo, hoặc chứa ký tự path như `../`) WHEN main xử lý translate/set-default THEN main **từ chối** với `INVALID_INPUT`; model lạ **không** được dựng vào URL Gemini (`gemini.ts:11`) hay prompt — không path/endpoint injection (invariant 3/7).
- AC-039 (SSRF): GIVEN luồng sync-models gọi provider WHEN kiểm tra outbound THEN mọi request **chỉ tới host trong `ALLOWED_ORIGINS`** (`origins.ts:7-13`), assert ở main; renderer giữ `connect-src 'self'`; không thêm host lạ.
- AC-040 (secret): GIVEN bất kỳ luồng sync/model/translate mới nào WHEN kiểm tra payload IPC / state renderer / log THEN **không nơi nào chứa giá trị API key**; chỉ có model metadata (id/label). (invariant 4)
- AC-041 (error): GIVEN endpoint list-models trả lỗi (mạng / 4xx / 5xx / body sai định dạng) WHEN sync THEN main trả `Result` `{ ok:false }` với code ổn định mới (vd `MODEL_SYNC_FAILED`), message generic; UI báo lỗi thân thiện; không lộ stack/đường dẫn/secret.
- AC-042 (scope sync): GIVEN chỉ Gemini được verify với key thật WHEN sync cho Claude/OpenAI THEN dùng **cùng interface** list-models; kết quả best-effort — nghiệm thu `MANUAL` (cần key thật). (phụ thuộc OQ-13)
- AC-043 (back-compat): GIVEN file config cũ chưa có field model/default WHEN app đọc config THEN không lỗi (first-run behavior); provider chưa sync model thì TranslateView dùng **model fallback** (OQ-17) cho tới khi sync.
- AC-044 (single-source constants): GIVEN thêm provider/context/tone mới WHEN mở rộng THEN vẫn chỉ sửa một chỗ ở `src/shared/providers.ts` (giữ FR-E1/FR-F1, AC-004 không bị phá bởi CR này).
- AC-045 (UI tiếng Việt): GIVEN các màn Settings/Translate WHEN hiển thị THEN toàn bộ copy bằng **tiếng Việt** (hoặc qua i18n catalog theo OQ-12); không có chuỗi hardcode rải rác trái `language-conventions.md`; không hardcode hex (giữ `useTheme()`).

## Out of scope (bổ sung)
- Tinh chỉnh tham số model (temperature, max tokens, top-p) — chỉ chọn model id ở CR này.
- Ước lượng token/cost theo model (IDEA-3) — vẫn backlog.
- Đa ngôn ngữ UI đầy đủ (nhiều locale). CR này chỉ đặt UI về **tiếng Việt**; hạ tầng i18n đa-locale là tùy chọn (OQ-12), không bắt buộc.
- Tự động sync model định kỳ/nền — chỉ sync khi user bấm.

## Open questions — cần user chốt trước khi bàn giao TL (kèm khuyến nghị BA)
1. **OQ-12 (đổi convention UI → tiếng Việt)**: `language-conventions.md` hiện default UI copy English; user muốn tiếng Việt. Chọn:
   - (A) **Hardcode tiếng Việt tập trung** (một module hằng số copy) — nhanh, đủ cho MVP một-ngôn-ngữ.
   - (B) **Thêm i18n layer** (vue-i18n) với catalog `vi` — mở rộng đa-locale sau, tốn hơn.
   - **Khuyến nghị: (A)** cho increment này (KISS/YAGNI — hiện chỉ cần 1 ngôn ngữ), đồng thời **cập nhật 1 dòng** trong `language-conventions.md` ghi nhận UI mặc định = tiếng Việt. Nâng lên (B) khi thực sự cần locale thứ 2.
2. **OQ-13 (phạm vi sync theo provider)**: (A) Làm cả 3 provider ngay; (B) **Gemini-first verified**, Claude/OpenAI dùng chung interface nhưng best-effort/`MANUAL`. **Khuyến nghị: (B)** — chỉ Gemini có key thật đã verify (`gemini.ts:6-9`), tránh nghiệm thu điều chưa kiểm chứng được.
3. **OQ-14 (định nghĩa "satisfying models" — bộ lọc)**: mỗi provider trả shape khác nhau. **Khuyến nghị**: lọc **per-provider** — Gemini: giữ model có `supportedGenerationMethods` chứa `generateContent`; OpenAI (`/v1/models` không có field capability): lọc heuristic theo tiền tố id (vd `gpt-`) hoặc hiển thị tất cả rồi để user bật/tắt; Claude: coi mọi model trả về là chat-capable. Xác nhận cách hiểu này.
4. **OQ-15 (default model per-provider hay 1 default toàn cục)**: **Khuyến nghị per-provider** — mỗi provider có tập model riêng nên default phải theo provider (khớp FR-J3/FR-J6).
5. **OQ-16 (dùng key nào để sync khi provider có nhiều key)**: (A) chỉ dùng key[0]; (B) **tái dùng rotation/auto-remove D4** (`src/main/services/translate.ts:18-56`) — thử lần lượt, 401/403 loại key. **Khuyến nghị: (B)** để hành vi nhất quán với luồng dịch và tự dọn key chết.
6. **OQ-17 (fallback khi chưa sync model)**: TranslateView chọn gì khi provider chưa có model nào enabled? **Khuyến nghị**: giữ **model hardcode hiện tại làm default fallback** (Gemini `gemini-flash-latest`…) cho tới lần sync đầu; hoặc chặn dịch tới khi sync. Chọn phương án.
7. **OQ-18 (`provider`+`model` trong TranslateRequest vs set-active toàn cục)**: (A) TranslateView đổi provider = gọi `setActiveProvider` (mutate global) rồi request chỉ mang `model`; (B) **request mang cả `provider` + `model`** cho từng lần dịch, main validate và dùng theo request. **Khuyến nghị: (B)** — rõ ràng, không lẫn "provider active để quản key" với "provider cho lần dịch này"; là **breaking change** contract `TranslateRequest` (`src/shared/ipc.ts:35-41`) — chấp nhận vì tiền-release.
8. **OQ-19 (label model hiển thị)**: dùng nguyên `modelId` hay map sang tên thân thiện? **Khuyến nghị**: hiển thị `modelId` (nguồn sự thật từ provider), không maintain bảng tên tay — YAGNI.

## Approval gate (CR này)
- ✅ **DONE — đã duyệt & merged `master`** (commit `abe7788`, task `model-selection-sync`). OQ-12…OQ-19 đã chốt; AC-031…AC-045 nay immutable và đã nghiệm thu (trừ các mục `MANUAL` cần key thật).
- OQ-12 chốt theo khuyến nghị (A): UI mặc định = tiếng Việt, copy tập trung ở `src/renderer/src/lib/copy.ts` (Epic L).
