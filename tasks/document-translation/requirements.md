# Requirements — document-translation (Epic C — Document Translation)

> STATUS: **APPROVED by user.** Task-level requirements cho **Epic C** (product AC gốc: AC-014…AC-016, `tasks/product-requirements/requirements.md:166-168`). Mint dãy AC **immutable** mới **AC-066…AC-075** (cao nhất trên disk trước đó = AC-065, task `local-storage-lingo`). Không tái sử dụng/renumber ID cũ. Giữ ràng buộc no-BE/no-DB và 8 invariant `security.md`.
>
> Quyết định nền cho task này: **D8** (cloud-data consent + toggle Settings), **D9** (IDEA-1 TTS add-on cross-cutting + IDEA-2 glossary gộp vào Epic C), **D10** (staged formats: `.txt`/`.md` trước; `.docx`/`.pdf` text follow-up; PDF-scan/OCR → Epic B). Xem `tasks/product-requirements/requirements.md` mục Locked decisions.

## Context
- Issue: none (bắt nguồn từ product-level Epic C + change request trực tiếp của user).
- Process(es) touched: **shared / main / preload / renderer** (toàn bộ — kênh IPC mới + view mới).
- Trust boundary — mọi việc đặc quyền chạy trong **main** sau IPC đã validate:
  - **Đọc file tài liệu**: path do **main** chọn qua native dialog (`dialog.showOpenDialog`), hoặc — nếu path đến từ renderer — confine bằng `safeJoin`/`resolveLingoPath` (invariant 5). Renderer **không** cung cấp path tuyệt đối.
  - **Ghi file kết quả**: qua native save dialog (main sở hữu path) hoặc ghi trong `.lingo` với confinement.
  - **Gọi AI provider** để dịch nội dung tài liệu — network egress, chỉ tới host allowlisted (invariant 7); tái dùng pipeline dịch hiện có.
  - **API key** đọc từ config bởi main, không bao giờ qua IPC sang renderer (invariant 4).
  - **Consent gửi cloud (D8)**: main là nơi kiểm tra cờ consent trước khi gửi nội dung tài liệu lên provider.
- Scaffold hiện có (cite verbatim, đã đối chiếu file:line — không dựng lại từ trí nhớ):
  - IPC channels hiện tại — `src/shared/ipc.ts:7-18` (`translate:run`, `settings:*`, `grammar:check`). Epic C thêm kênh mới (TL đặt tên, vd `document:translate`, `document:save`).
  - Error codes hiện tại — `src/shared/ipc.ts:20-30` (`INVALID_INPUT | MISSING_API_KEY | TRANSLATE_FAILED | CONFIG_WRITE_FAILED | INVALID_PROVIDER | ALL_KEYS_EXHAUSTED | PROVIDER_UNAVAILABLE | MODEL_SYNC_FAILED | GRAMMAR_CHECK_FAILED`). Epic C thêm code mới (TL đặt, vd `DOC_READ_FAILED`, `DOC_TRANSLATE_FAILED`, `UNSUPPORTED_FORMAT`, `CLOUD_CONSENT_REQUIRED`).
  - Envelope `Result<T> = {ok:true;data:T} | {ok:false;error:IpcError}` — `src/shared/ipc.ts:37-38`.
  - `MAX_TRANSLATE_TEXT = 5000` — `src/shared/ipc.ts:40` (giới hạn per-request text; tài liệu dài cần chiến lược chia đoạn — xem OQ-C1).
  - `TranslateRequest { text, from, to, context, tone, provider, model }` — `src/shared/ipc.ts:42-50` (mang `context`+`tone`+`provider`+`model` — Epic C tái dùng làm nền dịch từng đoạn).
  - Preload surface `window.api` (allowlist named methods) — `src/preload/index.ts:8-22`; type `Api` — `src/shared/ipc.ts:124-135`. Epic C thêm method mới (một-hàm-một-thao-tác, không raw `ipcRenderer`).
  - Path confinement: `safeJoin()` — `src/main/config/paths.ts:56-63`; `resolveLingoPath()` (safeJoin + realpath symlink guard) — `src/main/config/paths.ts:39-49`; `lingoRootPath()` — `src/main/config/paths.ts:15-17`.
  - Local store `.lingo`: `ensureLingoRoot()` — `src/main/config/lingo-store.ts:16-18`; `readLingoJson`/`writeLingoJson` — `src/main/config/lingo-store.ts:20-31`.
  - Config shape (non-secret app state + keys) — `ConfigShape` `src/main/config/key-store.ts:21-28`; legacy-safe `readConfig()` — `src/main/config/key-store.ts:98-121`; ghi `mode 0o600` `writeConfig()` — `src/main/config/key-store.ts:123-125`. **Cờ consent (D8) là field non-secret bổ sung ở đây** (đọc file cũ không lỗi theo cơ chế legacy hiện có).
  - Context/tone constants tập trung — `src/shared/providers.ts:20-48`; `ContextId = 'general' | 'it'` — `src/shared/providers.ts:20`. Glossary keyword suy theo context dùng chung nguồn này.
  - `isModelAllowed()` (trust-boundary gate cho model) — `src/main/config/key-store.ts:221-225`; provider host allowlist tái dùng cho SSRF.
  - Chưa có: SDK/parser `.docx`/`.pdf`, view tài liệu, kênh document — `package.json` (đánh dấu **new**).

## Problem
Người dùng cần dịch **cả một tài liệu** (không chỉ đoạn text dán tay) mà vẫn **giữ format** (đoạn, heading, danh sách…) và **không dịch nhầm keyword kỹ thuật** (thuật ngữ IT, tên riêng, mã lệnh). Nội dung tài liệu là dữ liệu nhạy cảm rời máy lên cloud provider, nên cần **một-lần đồng ý (consent)** minh bạch (D8). Scaffold hiện chỉ dịch text tĩnh per-request (giới hạn `MAX_TRANSLATE_TEXT`), chưa đọc/ghi file tài liệu, chưa có bảo vệ glossary, chưa có màn consent. Epic C bổ sung luồng chọn-đọc-dịch-lưu tài liệu, bắt đầu ở định dạng đơn giản `.txt`/`.md` (D10), giữ nguyên trust boundary: mọi fs/network/secret ở main sau IPC validate.

## User Stories
- US-C1: Là người dùng, tôi muốn chọn một file tài liệu và nhận bản dịch giữ nguyên cấu trúc để không phải copy từng đoạn.
- US-C2: Là người dùng, tôi muốn khai báo/giữ danh sách keyword được bảo vệ (glossary) để thuật ngữ kỹ thuật không bị dịch sai.
- US-C3: Là người dùng, tôi muốn được thông báo và đồng ý một lần rằng nội dung tài liệu sẽ gửi lên cloud provider, và bật/tắt được lựa chọn đó trong Settings.
- US-C4: Là người dùng, tôi muốn tải/lưu bản dịch ra file để dùng lại.

## Functional Requirements

### Epic C — Document translation (P1)
- FR-C1: Người dùng chọn **1 file tài liệu**. Định dạng hỗ trợ theo **staged** (D10): **P1 stage đầu = `.txt` + `.md`**; `.docx` và `.pdf` (text-based) là **follow-up staged** (cùng contract, thêm parser sau — OQ-C1); **PDF scan/OCR ngoài scope Epic C → Epic B**. Path do **main** chọn qua native open dialog; nếu path đến từ renderer thì confine bằng `safeJoin`/`resolveLingoPath` (`src/main/config/paths.ts:39-49,56-63`). Main đọc file, renderer không tự đọc fs.
- FR-C2: Bản dịch **giữ nguyên cấu trúc/format ở mức khả thi** (đoạn, heading, danh sách của `.md`; ngắt đoạn của `.txt`). Không cam kết giữ 100% layout phức tạp (xem Out of scope).
- FR-C3 (glossary — gộp IDEA-2, D9): **Không dịch** các keyword được bảo vệ (glossary/thuật ngữ). Danh sách keyword suy ra từ **context** đang chọn (vd `it` — `src/shared/providers.ts:20`) và/hoặc **do user tự khai**. Glossary do user khai được **persist để tái dùng** cho các lần dịch sau (vị trí lưu — OQ-C2). Keyword bảo vệ được truyền vào prompt để provider giữ nguyên.
- FR-C4: Dịch nội dung tài liệu **tái dùng pipeline dịch hiện có** (context + tone + provider + model theo `TranslateRequest` — `src/shared/ipc.ts:42-50`); tài liệu dài chia đoạn tôn trọng `MAX_TRANSLATE_TEXT` (`src/shared/ipc.ts:40`) — chiến lược chia/ghép do TL chốt (OQ-C1). Kênh IPC document mới validate ở main.
- FR-C5 (consent gửi cloud — D8, nâng NFR-9 thành requirement): Trước khi **bất kỳ** nội dung tài liệu rời máy lên provider, main kiểm tra **cờ consent một-lần**. Nếu chưa consent → main trả code `CLOUD_CONSENT_REQUIRED` (TL đặt tên chính thức), UI hiện màn/hộp thoại giải thích "nội dung sẽ gửi lên cloud provider" và nút đồng ý. Cờ consent là **field non-secret trong `config.json`** (`ConfigShape` — `src/main/config/key-store.ts:21-28`), **không phải secret**, ghi qua IPC validate ở main; **Settings có toggle** bật/tắt. Áp dụng cross-cutting cho mọi feature gửi cloud (NFR-C6).
- FR-C6: Cho phép **lưu/tải bản dịch ra file**. Đường dẫn ghi do **main** quản lý — qua native save dialog (main sở hữu path) hoặc ghi trong `.lingo` (`writeLingoJson`/confinement — `src/main/config/lingo-store.ts:20-31`). Renderer không đặt path tuyệt đối (invariant 5). Format output mặc định — OQ-C3.

## Non-Functional Requirements
- NFR-C1 (Security): Cả 8 invariant `security.md` giữ nguyên cho kênh document mới + view mới. Không tắt `contextIsolation`/`sandbox`, không expose raw `ipcRenderer` (giữ allowlist `src/preload/index.ts:8-22`).
- NFR-C2 (Path): Mọi path fs (đọc tài liệu, ghi output) confine trong main bằng `safeJoin`/`resolveLingoPath` (`src/main/config/paths.ts:39-49,56-63`); từ chối `..`/absolute/symlink escape (invariant 5). Renderer không cung cấp path tuyệt đối.
- NFR-C3 (Secret): API key (mọi provider) **không** qua IPC sang renderer, không vào bundle/DOM/log (invariant 4). Renderer chỉ nhận nội dung dịch + metadata.
- NFR-C4 (SSRF): Outbound dịch tài liệu chỉ tới host provider allowlisted (`ALLOWED_ORIGINS`, assert ở main — invariant 7); renderer giữ `connect-src 'self'`, không thêm host mới. Không fetch URL do renderer cung cấp.
- NFR-C5 (Error envelope): Kênh document trả `Result<T>` (`src/shared/ipc.ts:37-38`); code mới (`DOC_READ_FAILED`/`DOC_TRANSLATE_FAILED`/`UNSUPPORTED_FORMAT`/`CLOUD_CONSENT_REQUIRED` — tên chính thức TL chốt) khai báo **tập trung** ở `src/shared/ipc.ts:20-30`; message generic, không lộ stack/đường dẫn/secret.
- NFR-C6 (Privacy/consent — D8, nâng NFR-9): Nội dung tài liệu là dữ liệu nhạy cảm — **không log nội dung đầy đủ**; **không gửi cloud trước khi có consent**. Cơ chế consent + toggle Settings áp dụng cho **mọi feature gửi cloud** (text/ảnh/audio/tài liệu), không chỉ Epic C.
- NFR-C7 (UI / no dynamic exec): View tài liệu dùng Tailwind token + `useTheme()`, không hardcode hex; **không** `v-html`/`innerHTML` với nội dung tài liệu/bản dịch (invariant 8). Copy tiếng Việt tập trung ở `src/renderer/src/lib/copy.ts` (Epic L convention).

## Acceptance Criteria

> **Epic C = AC-066 … AC-075** (immutable). Các AC phụ thuộc chất lượng dịch provider thật là `MANUAL`.

- AC-066: GIVEN người dùng chọn một file `.txt` hoặc `.md` WHEN chạy dịch tài liệu THEN main đọc file (path do main chọn qua dialog hoặc confine bằng `safeJoin`/`resolveLingoPath`), dịch nội dung, và trả bản dịch **giữ cấu trúc đoạn/heading/list** ở mức khả thi; kết quả hiển thị ở renderer. `MANUAL` (cần provider thật).
- AC-067: GIVEN người dùng chọn một định dạng chưa hỗ trợ ở stage hiện tại (vd `.docx`/`.pdf` khi parser chưa bật, hoặc file nhị phân khác) WHEN xử lý THEN main trả code `UNSUPPORTED_FORMAT` (không gọi provider) và UI báo định dạng chưa hỗ trợ; không crash.
- AC-068: GIVEN context=`it` với keyword bảo vệ đã biết (glossary suy từ context) WHEN dịch tài liệu chứa keyword đó THEN các keyword bảo vệ **không bị dịch** (verify bằng sample có keyword đã biết). `MANUAL`.
- AC-069: GIVEN người dùng tự khai một glossary keyword WHEN lưu rồi dịch một tài liệu sau đó THEN glossary được **persist** và áp dụng lại (keyword giữ nguyên), không phải khai lại mỗi lần (IDEA-2/D9).
- AC-070: GIVEN người dùng **chưa** đồng ý gửi dữ liệu lên cloud (cờ consent = false) WHEN bấm dịch tài liệu THEN main **không gửi nội dung lên provider**, trả code `CLOUD_CONSENT_REQUIRED`, và UI hiện màn giải thích + nút đồng ý (D8/NFR-C6).
- AC-071: GIVEN người dùng bật/tắt toggle consent trong Settings WHEN lưu THEN cờ được ghi vào `config.json` như **field non-secret** qua IPC validate ở main; file config cũ (thiếu field) đọc **không lỗi** (legacy-safe `readConfig()` — `src/main/config/key-store.ts:98-121`); cờ **không** phải secret và không lẫn với key.
- AC-072: GIVEN path tài liệu (hoặc path lưu output) do renderer cung cấp có `..`/absolute/symlink escape WHEN main xử lý THEN bị `safeJoin`/`resolveLingoPath` từ chối (`src/main/config/paths.ts:39-49,56-63`), trả `INVALID_INPUT`; không đọc/ghi ngoài vùng cho phép (invariant 5).
- AC-073: GIVEN người dùng lưu bản dịch WHEN main ghi file THEN ghi qua native save dialog (main sở hữu path) hoặc trong `.lingo` với confinement; renderer không đặt được path tùy ý; file kết quả tồn tại và đọc lại được.
- AC-074: GIVEN bất kỳ lỗi nào ở luồng document (đọc file lỗi / provider lỗi / body sai định dạng) WHEN xảy ra THEN main trả `Result` `{ ok:false }` với code ổn định (khai báo ở `src/shared/ipc.ts:20-30`), message **generic**; UI báo lỗi thân thiện; **không** lộ stack/đường dẫn/secret.
- AC-075: GIVEN bất kỳ luồng dịch tài liệu nào WHEN kiểm tra payload IPC / state renderer / log THEN **không nơi nào chứa giá trị API key**; nội dung được gửi tới provider **chỉ trong main**, outbound chỉ tới host allowlisted (`ALLOWED_ORIGINS`, invariant 7); renderer giữ `connect-src 'self'`.

## Out of scope
- `.docx`/`.pdf` (text-based) ở **stage đầu** — là follow-up staged cùng contract (D10, OQ-C1); PDF **scan/OCR ngoài scope Epic C** → thuộc Epic B (ảnh).
- Giữ **100%** format tài liệu phức tạp (bảng lồng, layout DTP, ảnh nhúng, footnote) — chỉ "ở mức khả thi".
- Dịch **nhiều file cùng lúc / batch folder** — stage đầu là 1 file/lần (có thể mở rộng sau).
- Backend/DB, đồng bộ đám mây bản dịch — giữ ràng buộc no-BE/no-DB; chỉ file local (`config.json`, `.lingo`).
- Dịch tài liệu **offline hoàn toàn** (không mạng) — nội dung đi qua cloud provider (D3), có consent (D8).
- IDEA-1 (TTS/phát âm) — là **add-on cross-cutting** (D9), không thuộc phạm vi nghiệm thu Epic C.

## Open questions
- OQ-C1 (chia đoạn + parser follow-up): Chiến lược chia tài liệu dài tôn trọng `MAX_TRANSLATE_TEXT` (`src/shared/ipc.ts:40`) và giữ ranh giới format; và lib parse `.docx`/`.pdf` (local parse để trích text **trước khi** gửi provider — theo D3/D10) khi bật stage sau. **TL chốt** khi thiết kế.
- OQ-C2 (vị trí lưu glossary): Glossary user-khai lưu ở `config.json` (`ConfigShape` — `src/main/config/key-store.ts:21-28`) hay file riêng trong `.lingo` (`src/main/config/lingo-store.ts:20-31`)? Nên chọn nơi **dùng chung được cho A/B/C/D** (mở rộng IDEA-2). **TL chốt.**
- OQ-C3 (format output khi lưu): Bản dịch lưu ra cùng định dạng nguồn (`.md`→`.md`, `.txt`→`.txt`) hay cho user chọn; đặt tên file mặc định. **TL/user chốt** khi vào thiết kế.

## Approval gate
- ✅ User đã **APPROVE** default khuyến nghị (Q1–Q4): Epic C chi tiết trước; consent một-lần + toggle Settings (D8); IDEA-1 add-on + IDEA-2 gộp Epic C (D9); staged `.txt`/`.md` trước, `.docx`/`.pdf` follow-up, OCR→Epic B (D10).
- ✅ Dãy AC **immutable** AC-066…AC-075 đã mint (không đụng ID cũ ≤ AC-065).
- **Bước tiếp theo**: bàn giao **TL** (`/tl`) để thiết kế kênh IPC document + parser + chiến lược chia đoạn + vị trí glossary/consent. HARD-GATE BA→TL đã mở (requirements.md tồn tại + user duyệt).
