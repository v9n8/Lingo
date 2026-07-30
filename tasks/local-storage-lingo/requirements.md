# Requirements — local-storage-lingo (INFRA `.lingo` local storage)

> STATUS: **APPROVED — 2026-07-30.** Task cấp-epic thuộc **INFRA (P1)** trong `tasks/product-requirements/requirements.md`, là **nền tảng cho Epic D** (session/report) và các consumer file khác (Epic C output, IDEA-6 history). Giữ ràng buộc no-BE/no-DB + 8 invariant. AC-ID nối tiếp dãy immutable từ **AC-059** (AC cuối trước đó = AC-058, grammar-check).

## Locked decisions trong task này (user ủy quyền BA tự chốt Q2/Q3)

- **DL-1 (Q2 — scope) = INFRA thuần, lát cắt tối thiểu security-first.** Phạm vi đúng 3 primitive:
  1. Định nghĩa **root `.lingo`** dưới `app.getPath('userData')` (D7) + **ensure/tạo idempotent lúc app khởi động**.
  2. **`resolveLingoPath(relative)`** — primitive path-confinement, tái dùng `safeJoin` (`paths.ts:14-21`), từ chối `..`/absolute/symlink escape (invariant 5). Đây là **deliverable bảo mật chính**.
  3. **Đọc/ghi JSON confine** (`readLingoJson`/`writeLingoJson`) — primitive lưu trữ đúng mục đích tồn tại của `.lingo` (FR-N1 "lưu session, report").
  - **DEFER (out of scope):** `list`/`delete`/`rename`, **mọi kênh IPC/preload/renderer**, mọi UI/feature, schema session/report. Chúng đi kèm **consumer đầu tiên** (Epic C/D).
  - **Lý do (KISS/YAGNI/security):** KISS — một module main, không UI, không IPC. YAGNI — chỉ dựng primitive có **≥3 consumer chắc chắn sắp tới** (Epic C output, D-session, D-report → đủ Rule-of-Three cho read/write JSON); **không** dựng `list`/`delete`/IPC khi chưa ai gọi. Security-first — khóa **invariant 5** (confinement) và giữ **invariant 4** (`.lingo` **không** chứa API key; key vẫn ở `config.json` qua store hiện có) *trước khi* bất kỳ epic nào ghi vào `.lingo`.

- **DL-2 (Q3 — OQ-9 màn đồng ý gửi dữ liệu lên cloud) = OUT of scope task này.** OQ-9 vẫn **mở ở product-level**.
  - **Lý do (SRP/KISS):** `.lingo` là **local-only, không network, không rời máy** — nhồi màn consent cloud vào đây phá SRP và làm chậm nền tảng. OQ-9 nên gắn vào epic **thực sự gửi loại dữ liệu mới lên cloud** (B ảnh / D audio) hoặc thành task cross-cutting riêng. Ghi nhận: text đã rời máy từ MVP nên OQ-9 vẫn đáng làm sớm — nhưng **không thuộc** slice storage này.

## Context

- Issue: none (từ product-requirements.md, Epic INFRA — FR-N1/FR-N2, AC-029).
- Process(es) touched: **main only.** Không đụng `preload`/`renderer`; `shared` **không** thêm channel/type ở slice này (DL-1).
- Trust boundary — mọi việc chạy trong **main**:
  - fs dưới `.lingo` **chỉ do main thực hiện**; renderer là untrusted và **không cung cấp path nào** trong task này (chưa có IPC).
  - Mọi path resolve qua **`resolveLingoPath` → `safeJoin`**, confine trong root `.lingo`, từ chối `..`/absolute/symlink (invariant 5).
  - Secret: `.lingo` **không bao giờ** lưu API key — key giữ nguyên ở `config.json` qua api-key store hiện có (invariant 4).
- Scaffold đã có:
  - userData paths (nơi `config.json` cư trú) — `src/main/config/paths.ts:5-7`.
  - `safeJoin()` confinement helper **đã có nhưng chưa dùng** — `src/main/config/paths.ts:14-21` (task này là consumer đầu tiên của nó).
  - App lifecycle + BrowserWindow + hardening — `src/main/index.ts` (điểm gắn ensure-`.lingo` lúc `app.whenReady`/startup).
  - D7 đã chốt: `.lingo` dưới `app.getPath('userData')`.
  - Không có DB/server; chỉ file local.

## Problem

Các epic backlog cần một chỗ **local, an toàn** để ghi/đọc file (session + report cho D, file kết quả cho C, history cho IDEA-6). Hiện chưa có root `.lingo`, và helper confinement `safeJoin` tồn tại nhưng **chưa được dùng** — nghĩa là mọi fs tương lai dưới `.lingo` đang thiếu một ranh giới bảo mật thống nhất. Task này dựng **ranh giới lưu trữ `.lingo` đã được vet bảo mật** (tạo root + resolver confine + đọc/ghi JSON) để các epic sau chỉ việc tái dùng, không mỗi nơi tự resolve path (tránh lỗ hổng traversal lặp lại).

## User Stories

- US-14: Là **người dùng cài app lần đầu**, tôi muốn app tự tạo vùng lưu trữ cục bộ mà không cần thao tác gì và không lỗi, để các tính năng sau (meeting/tài liệu) có chỗ lưu.
- US-15: Là **maintainer/dev của epic sau (C/D)**, tôi muốn một API main duy nhất, confine sẵn, để đọc/ghi file dưới `.lingo` mà không phải tự xử lý an toàn path, để mọi fs dưới `.lingo` an toàn theo mặc định.

## Functional Requirements

- **FR-LS1** (⊇ FR-N1): Định nghĩa **root `.lingo`** = `path.join(app.getPath('userData'), '.lingo')`, tập trung ở `src/main/config/paths.ts` (cùng chỗ với userData paths hiện có `:5-7`); không rải magic string.
- **FR-LS2** (⊇ FR-N1): Lúc app khởi động (`src/main/index.ts`, sau `app.whenReady`), main **ensure `.lingo` tồn tại** — tạo nếu chưa có, **idempotent**, **không clobber** nội dung nếu đã có.
- **FR-LS3** (⊇ FR-N2): Cung cấp **`resolveLingoPath(relativePath: string): string`** trong main, dựng trên **`safeJoin`** (`paths.ts:14-21`), confine trong root `.lingo`; **ném lỗi/không trả path** khi input chứa `..`, path tuyệt đối, hoặc thoát ra ngoài root (invariant 5).
- **FR-LS4**: Cung cấp primitive **đọc/ghi JSON confine** (`readLingoJson`/`writeLingoJson`) đi **qua `resolveLingoPath`** — mọi fs dưới `.lingo` bắt buộc qua resolver, không ai `fs.*` trực tiếp với path thô.
- **FR-LS5** (YAGNI guard): Slice này **không thêm** channel IPC, không sửa `src/preload/index.ts`, không thêm type contract renderer-facing ở `src/shared/ipc.ts`. `list`/`delete`/`rename` và bề mặt IPC **defer** sang consumer đầu tiên.
- **FR-LS6** (secret separation): Store `.lingo` **không đọc/ghi API key**; key giữ ở `config.json` qua api-key store hiện có. `.lingo` chỉ chứa dữ liệu **không nhạy-cảm-secret** (session/report/history).

## Non-Functional Requirements

- **NFR-LS1** (Security — invariant 5): Mọi path dưới `.lingo` confine qua `safeJoin`; từ chối `..`/absolute/symlink. Main quyết path hợp lệ, không phải renderer.
- **NFR-LS2** (Security — invariant 4): `.lingo` **không** chứa secret; không log đường dẫn tuyệt đối/nội dung nhạy cảm.
- **NFR-LS3** (No DB — NFR-6): Chỉ file local dưới `userData`; không thêm DB/server.
- **NFR-LS4** (First-run/back-compat): Cài đặt cũ chưa có `.lingo` vẫn chạy; ensure là idempotent, first-run không lỗi.
- **NFR-LS5** (Error handling): Lỗi fs (ghi thất bại, JSON hỏng khi đọc) **không ném raw qua boundary** — vì slice này chưa có IPC, hàm main trả lỗi có kiểu rõ ràng; **khi** consumer đầu tiên thêm IPC, phải map sang `Result<T>` với **code mới khai báo tập trung** ở `src/shared/ipc.ts:21-30` (vd `LINGO_IO_FAILED` — TL đặt tên khi đó). Không lộ path tuyệt đối/secret.
- **NFR-LS6** (Invariant 2 giữ nguyên): Preload allowlist **không đổi** ở slice này (không kênh mới) → không mở rộng bề mặt tấn công.

## Acceptance Criteria

> Mint mới từ **AC-059** (nối tiếp AC-058 — grammar-check, đã xác nhận là AC cuối). **AC-059 bao trùm product AC-029.** **AC-030** (SSRF/network `ALLOWED_ORIGINS`) **KHÔNG thuộc task storage này** — giữ ở product/network-level (đã enforce từ MVP); ghi rõ ở Out of scope.

- **AC-059** (⊇ AC-029): GIVEN app cài mới, chưa có thư mục `.lingo` WHEN app khởi động (`app.whenReady`) THEN main tạo `.lingo` dưới `app.getPath('userData')` và app chạy bình thường (first-run không lỗi). Verify: `pnpm dev` + kiểm thư mục userData, hoặc unit test với userData tạm.
- **AC-060**: GIVEN `.lingo` đã tồn tại kèm file bên trong WHEN app khởi động lại THEN ensure là **idempotent** — thư mục/nội dung cũ **không bị xóa/ghi đè**.
- **AC-061** (invariant 5): GIVEN `relativePath` chứa `..`, path tuyệt đối, hoặc symlink thoát root WHEN gọi `resolveLingoPath` THEN **bị từ chối** (ném lỗi/không trả path) và **không** truy cập file ngoài `.lingo`. Unit test các case traversal.
- **AC-062**: GIVEN `relativePath` hợp lệ (tên file thường, subdir trong `.lingo`) WHEN gọi `resolveLingoPath` THEN trả path **nằm trong** root `.lingo`. Unit test.
- **AC-063** (round-trip): GIVEN một object JSON WHEN `writeLingoJson(rel, obj)` rồi `readLingoJson(rel)` THEN đọc lại đúng object đã ghi; file nằm trong `.lingo`; cả hai đi qua `resolveLingoPath`. Unit test với userData tạm.
- **AC-064** (invariant 4 — secret separation): GIVEN store `.lingo` WHEN kiểm tra code/hành vi THEN nó **không đọc/ghi API key**; key vẫn chỉ ở `config.json`; không nơi nào trong `.lingo` chứa giá trị key. Verify: code review + test.
- **AC-065** (invariant 2 — YAGNI/allowlist): GIVEN slice hoàn tất WHEN so bề mặt preload/IPC THEN **không có channel/preload method mới** (`src/preload/index.ts` + `src/shared/ipc.ts` không thêm kênh renderer-facing); allowlist giữ nguyên. Verify: diff review.

## Out of scope

- **`list`/`delete`/`rename`** và mọi CRUD ngoài read/write JSON — defer sang consumer đầu tiên (Rule of Three).
- **Mọi bề mặt IPC/preload/renderer/UI** cho `.lingo` — chưa có consumer renderer ở slice này.
- **Schema session/report**, tính năng history (IDEA-6), export report — thuộc Epic C/D.
- **OQ-9** (màn đồng ý gửi cloud) — DL-2, giữ mở ở product-level.
- **AC-030 / SSRF / `ALLOWED_ORIGINS`** — network invariant, đã enforce, không thuộc storage task.
- Mã hóa nội dung `.lingo` (safeStorage) — cân nhắc khi lưu dữ liệu nhạy cảm ở epic sau, không phải nền tảng này.

## Open questions

- Không có OQ chặn slice này. (OQ-5 định dạng doc/report và OQ-10 độ trễ meeting thuộc Epic C/D, không ảnh hưởng nền tảng storage.)

## Approval gate

- ✅ User đã duyệt DRAFT (DL-1 scope tối thiểu + DL-2 loại OQ-9) — 2026-07-30.
- ✅ Mốc **AC-059** đã xác nhận tuyệt đối (AC-058 là AC cuối trước đó).
- ➡️ Sẵn sàng bàn giao TL.
