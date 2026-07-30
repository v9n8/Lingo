# Requirements — Model selection & sync + UI tiếng Việt (Epic J + L)

> STATUS: **FINALIZED — decisions locked (DJ1–DJ8).** Increment mới trên nhánh `feature/multi-provider-translate`, mở rộng **Epic A/E/F + G** đã implement. Tiếp tục dãy AC-ID **immutable**: **AC-031 … AC-045** (KHÔNG đổi AC-001…AC-030). Giữ ràng buộc no-BE/no-DB và 8 invariant bảo mật.
>
> Nguồn: tách từ section CR trong `tasks/product-requirements/requirements.md` (2026-07-29) sau khi user duyệt OQ-12…OQ-19. HARD-GATE: chỉ bàn giao `/tl` sau khi user duyệt file này.

## Scope

**Epic J = P0 increment hiện tại**: quản lý/đồng bộ model theo provider ở Settings (sync danh sách, enable/disable, default model per-provider), default context/tone/provider dùng làm giá trị khởi tạo ở TranslateView, và TranslateView thêm selector provider + model. **Epic L (cross-cutting)**: chuyển UI copy sang tiếng Việt.

## Locked decisions (DJ1–DJ8)

| # | OQ | Quyết định đã chốt |
|---|-----|--------------------|
| DJ1 | OQ-12 | **(A)** Hardcode tiếng Việt tập trung một module copy (KISS/YAGNI — chỉ 1 ngôn ngữ). Cập nhật **1 dòng** trong `language-conventions.md` ghi nhận UI mặc định = tiếng Việt. Chưa thêm i18n đa-locale. |
| DJ2 | OQ-13 | **(A) Cả 3 provider ngay** (Gemini/Claude/OpenAI) qua chung một interface list-models. Chỉ **Gemini** có key thật đã verify → happy-path sync của **Claude/OpenAI nghiệm thu `MANUAL`** (cần key thật), nhưng AC vẫn cover endpoint + filter cho cả 3. |
| DJ3 | OQ-14 | Lọc **"satisfying models" per-provider**: Gemini — model có `supportedGenerationMethods` chứa `generateContent`; OpenAI — heuristic theo tiền tố id (vd `gpt-`); Claude — coi mọi model trả về là chat-capable. |
| DJ4 | OQ-15 | **Default model per-provider** (mỗi provider có tập model riêng). |
| DJ5 | OQ-16 | **(B)** Tái dùng rotation/auto-remove D4 (`src/main/services/translate.ts:18-56`) khi sync — thử key lần lượt, 401/403 loại key; nhất quán với luồng dịch. |
| DJ6 | OQ-17 | Giữ **model hardcode hiện tại làm fallback default** (Gemini `gemini-flash-latest`, Claude `claude-opus-4-8`, OpenAI `gpt-4o-mini`) khi provider chưa sync — không chặn dịch. |
| DJ7 | OQ-18 | **(B)** `TranslateRequest` mang cả **`provider` + `model`** mỗi lần dịch; main validate và dùng theo request. Breaking `TranslateRequest` (`src/shared/ipc.ts:35-41`) — chấp nhận vì pre-release. |
| DJ8 | OQ-19 | Hiển thị **tên thân thiện (display name)**, nhưng **value gửi đi vẫn là `modelId`**. Gemini dùng `displayName` từ API model list; provider không có displayName → fallback về `modelId`. Metadata trả renderer gồm cả `{ id, displayName }`. |

## Context

- Process(es) touched: **shared / main / preload / renderer** (toàn bộ).
- Trust boundary mới — **liệt kê/đồng bộ model của provider chạy ở main**, sau IPC đã validate:
  - Gọi endpoint **list-models** của provider bằng key đã lưu — **network egress**, chỉ tới host trong `ALLOWED_ORIGINS` (`src/main/adapters/providers/origins.ts:7-13`). **Cả 3 host (gemini/claude/openai) đã allowlisted sẵn → không cần thêm host/CSP mới.**
  - **Key không bao giờ qua IPC** (invariant 4): main dùng key gọi list-models; renderer chỉ nhận **metadata model `{ id, displayName }`** — dữ liệu an toàn.
  - **`model` do renderer chọn là input không tin cậy**: Gemini nhét model vào **URL path** (`src/main/adapters/providers/gemini.ts:11` — `/v1beta/models/${MODEL}:generateContent`). Main **phải validate** `model` thuộc tập model đã-sync/enabled của provider trước khi dựng URL (chống path/endpoint injection, invariant 3/7).
- Scaffold hiện có liên quan (cite verbatim):
  - **Model đang HARDCODE 1 id/adapter**: `gemini-flash-latest` — `src/main/adapters/providers/gemini.ts:10-11`; `claude-opus-4-8` — `src/main/adapters/providers/claude.ts:10`; `gpt-4o-mini` — `src/main/adapters/providers/openai.ts:10`. CR này biến model thành **user-configurable**.
  - `TranslateRequest { text, from, to, context, tone }` — `src/shared/ipc.ts:35-41` (**chưa có `model`/`provider`**).
  - `SettingsData { activeProvider, providers }` — `src/shared/ipc.ts:69-72` (**chưa có model/default**).
  - Channels + `Api` surface — `src/shared/ipc.ts:7-13`, `:79-85`, `src/preload/index.ts:8-14` (chưa có kênh list/sync model).
  - Config lưu `{ activeProvider, providers: Record<Provider,string[]> }` — `src/main/config/key-store.ts:12-15` (**chưa lưu** enabled-models/default-model/default-context/default-tone).
  - `DEFAULT_CONTEXT`/`DEFAULT_TONE` là hằng số compile-time dùng trực tiếp làm giá trị khởi tạo — `src/shared/providers.ts:32,48`, `src/renderer/src/views/TranslateView.vue:11`. CR này thay bằng **default do user cấu hình, persist trong config**.
  - SettingsView hiện chỉ có selector active-provider + quản lý key — `src/renderer/src/views/SettingsView.vue:34-101` (chưa có UI model).
  - Rotation/auto-remove key (D4) — `src/main/services/translate.ts:18-56` (dùng lại cho luồng sync — DJ5).
  - `connect-src 'self'` renderer + SSRF qua `ALLOWED_ORIGINS` ở main (AC-030 / plan §8 Q5) — giữ nguyên.

## Problem

Model dịch đang bị **cứng** trong từng adapter, nên (a) người dùng không đổi được model theo nhu cầu chất-lượng/chi-phí, (b) khi provider đổi/deprecate model id, app phải sửa code. Người dùng cần: ở **Settings** đồng bộ danh sách model khả dụng của mỗi provider, bật/tắt model muốn dùng, và đặt **mặc định** (provider, model, context, tone); ở **màn dịch** chọn nhanh provider + model cho từng lần dịch. UI cần **tiếng Việt** (thay đổi convention hiện default English).

## Epics & priority

| Epic | Nội dung | Ưu tiên |
|---|---|---|
| J | Chọn & đồng bộ model theo provider (sync list, enable/disable, default model per-provider), default context/tone/provider cho TranslateView; TranslateView chọn provider + model | **P0** |
| L (cross-cutting) | UI copy tiếng Việt (đổi convention) | **P0** (kèm J) |

## User Stories

- US-10: Là người dùng, tôi muốn ở Settings bấm "Đồng bộ model" cho từng provider để lấy danh sách model khả dụng (đã lọc về model dịch/sinh văn bản) và bật/tắt model tôi muốn dùng.
- US-11: Là người dùng, tôi muốn đặt **provider mặc định**, **model mặc định** (theo provider), **context mặc định** và **tone mặc định** để màn dịch mở ra đúng lựa chọn quen thuộc.
- US-12: Là người dùng, tôi muốn ngay tại màn dịch chọn nhanh provider và model cho từng lần dịch mà không phải vào Settings.
- US-13: Là người dùng, tôi muốn toàn bộ giao diện hiển thị bằng tiếng Việt.

## Functional Requirements

### Epic J — Model selection & sync (P0)

- **FR-J1**: Ở Settings, **mỗi provider** có nút **"Đồng bộ model"**. Khi bấm, **main** gọi endpoint list-models của provider (bằng key đã lưu của provider đó), lọc về các model hỗ trợ sinh văn bản/dịch (per-provider — DJ3), và trả về renderer **metadata model `{ id, displayName }`** (DJ8). Key không rời main.
- **FR-J2**: Mỗi model có **toggle enable/disable**, lưu **per-provider** trong config. **Chỉ model `enabled`** mới xuất hiện làm lựa chọn ở TranslateView.
- **FR-J3**: Settings có selector **"model mặc định"** cho **mỗi provider** (DJ4), chọn trong tập model `enabled` của provider đó.
- **FR-J4**: Settings có selector **default context** + **default tone**; đây là **giá trị khởi tạo** của TranslateView (thay việc dùng trực tiếp hằng số `DEFAULT_CONTEXT`/`DEFAULT_TONE` — `TranslateView.vue:11`). Hằng số cũ vẫn là fallback khi user chưa đặt.
- **FR-J5**: **Default provider** (kế thừa `activeProvider` — `src/shared/ipc.ts:69-72`) là provider khởi tạo ở TranslateView.
- **FR-J6**: TranslateView có thêm **2 selector**: chọn **provider** và chọn **model** (hiển thị `displayName`, value = `modelId` — DJ8). Giá trị mặc định lấy từ Settings (default provider + default model của provider đó). **Đổi provider** ở TranslateView **cập nhật lại danh sách model** theo provider đã chọn.
- **FR-J7**: `TranslateRequest` mang thêm **`provider` + `model`** cho từng lần dịch (DJ7). Adapter dùng **model do người dùng chọn** thay cho hằng số `MODEL` hardcode (`gemini.ts:10`, `claude.ts:10`, `openai.ts:10`).
- **FR-J8**: **Kênh IPC mới** (TL chốt tên/kiểu, ví dụ `settings:sync-models`, `settings:set-model-enabled`, `settings:set-default-model`, `settings:set-defaults`): tất cả **validate ở main**. Config json (`key-store.ts:12-15`) **mở rộng** lưu, per-provider: danh sách `{ modelId, displayName, enabled }` + `defaultModel`; và toàn cục `defaultContext`, `defaultTone`. Renderer chỉ nhận **metadata**, không nhận key.
- **FR-J9**: Main **validate** `model` (ở cả translate và set-default) **thuộc tập model đã-sync/enabled** của provider trước khi sử dụng; từ chối giá trị lạ (chống nhét model tùy ý vào URL/prompt).
- **FR-J10**: **Sync cho cả 3 provider** (DJ2) qua chung một interface list-models; Gemini verified với key thật, Claude/OpenAI best-effort `MANUAL`.
- **FR-J11**: Luồng sync tái dùng **rotation/auto-remove D4** (DJ5) khi provider có nhiều key — thử lần lượt, 401/403 loại key hết hiệu lực.

### Epic L — UI language (P0, cross-cutting)

- **FR-L1**: UI copy các màn **Settings** và **Translate** hiển thị **tiếng Việt**, tập trung ở **một module hằng số copy** (DJ1) — không hardcode chuỗi rải rác. Cập nhật 1 dòng trong `language-conventions.md` ghi nhận UI mặc định = tiếng Việt.

## Non-Functional Requirements

- **NFR-11 (SSRF — sync)**: Mọi outbound của list-models **chỉ tới host trong `ALLOWED_ORIGINS`** (`origins.ts:7-13`), assert ở main; renderer giữ `connect-src 'self'`. Không thêm host mới.
- **NFR-12 (Secret — sync)**: Key dùng gọi list-models **không qua IPC**, không vào bundle/DOM/log (invariant 4). Model metadata (`id`/`displayName`) là dữ liệu an toàn.
- **NFR-13 (Error envelope — sync)**: Lỗi list-models trả `Result` với **code ổn định mới** (TL đặt, vd `MODEL_SYNC_FAILED`) khai báo tập trung ở `src/shared/ipc.ts:16-23`; message generic, không lộ stack/path/secret.
- **NFR-14 (Back-compat config)**: Config cũ (thiếu field model/default) đọc được, thiếu field → mặc định an toàn (first-run không lỗi), theo cách `readConfig()` hiện xử lý legacy (`key-store.ts:38-55`).

## Acceptance Criteria (immutable — AC-031 … AC-045)

> Các AC quality-liên-quan-provider-thật là `MANUAL`.

- **AC-031**: GIVEN provider `gemini` đã có ≥1 key WHEN người dùng bấm "Đồng bộ model" ở Settings THEN **main** gọi endpoint list-models của Gemini (host trong `ALLOWED_ORIGINS`) bằng key đã lưu, lọc về model hỗ trợ `generateContent`, và renderer nhận **danh sách model `{ id, displayName }`** — key không rời main. `MANUAL` (cần key thật).
- **AC-032**: GIVEN provider được sync **chưa có key nào** WHEN bấm "Đồng bộ model" THEN main trả code `MISSING_API_KEY` (không gọi network) và UI hướng dẫn thêm key trước.
- **AC-033**: GIVEN đã có danh sách model của một provider WHEN người dùng bật/tắt toggle một model THEN trạng thái `enabled` được lưu vào config qua IPC đã validate ở main, và **chỉ model `enabled`** xuất hiện ở selector model của TranslateView.
- **AC-034**: GIVEN các model `enabled` của một provider WHEN người dùng chọn "model mặc định" ở Settings THEN lựa chọn được lưu **per-provider** và trở thành **giá trị khởi tạo model** của TranslateView cho provider đó.
- **AC-035**: GIVEN người dùng đặt default context + default tone ở Settings WHEN mở lại TranslateView THEN 2 selector context/tone khởi tạo đúng giá trị đã lưu (thay cho `DEFAULT_CONTEXT`/`DEFAULT_TONE` cứng — `TranslateView.vue:11`).
- **AC-036**: GIVEN TranslateView WHEN mở màn THEN có selector **provider** + selector **model** (hiển thị `displayName`, value = `modelId`); provider khởi tạo = default provider, model khởi tạo = default model của provider đó; **đổi provider** thì danh sách model được nạp lại theo provider mới.
- **AC-037**: GIVEN người dùng chọn provider=X, model=Y rồi bấm Translate THEN request IPC mang `provider=X, model=Y`; main **validate Y thuộc tập model enabled của X** rồi gọi adapter X với model Y (không dùng hằng số hardcode `gemini.ts:10`/`claude.ts:10`/`openai.ts:10`). `MANUAL` cho chất lượng.
- **AC-038 (trust boundary)**: GIVEN renderer gửi `model` **không thuộc** tập enabled của provider (giả mạo, hoặc chứa ký tự path như `../`) WHEN main xử lý translate/set-default THEN main **từ chối** với `INVALID_INPUT`; model lạ **không** được dựng vào URL Gemini (`gemini.ts:11`) hay prompt — không path/endpoint injection (invariant 3/7).
- **AC-039 (SSRF)**: GIVEN luồng sync-models gọi provider WHEN kiểm tra outbound THEN mọi request **chỉ tới host trong `ALLOWED_ORIGINS`** (`origins.ts:7-13`), assert ở main; renderer giữ `connect-src 'self'`; không thêm host lạ.
- **AC-040 (secret)**: GIVEN bất kỳ luồng sync/model/translate mới nào WHEN kiểm tra payload IPC / state renderer / log THEN **không nơi nào chứa giá trị API key**; chỉ có model metadata (`id`/`displayName`). (invariant 4)
- **AC-041 (error)**: GIVEN endpoint list-models trả lỗi (mạng / 4xx / 5xx / body sai định dạng) WHEN sync THEN main trả `Result` `{ ok:false }` với code ổn định mới (vd `MODEL_SYNC_FAILED`), message generic; UI báo lỗi thân thiện; không lộ stack/đường dẫn/secret.
- **AC-042 (scope sync — cả 3 provider)**: GIVEN sync được làm cho **cả 3 provider** qua cùng interface list-models WHEN sync Gemini/Claude/OpenAI THEN mỗi provider lọc model theo luật per-provider (DJ3); Gemini verified, **Claude/OpenAI nghiệm thu `MANUAL`** (cần key thật).
- **AC-043 (back-compat + fallback)**: GIVEN file config cũ chưa có field model/default WHEN app đọc config THEN không lỗi (first-run behavior); provider chưa sync model thì TranslateView dùng **model fallback hardcode** (DJ6 — `gemini-flash-latest`/`claude-opus-4-8`/`gpt-4o-mini`) cho tới khi sync.
- **AC-044 (single-source constants)**: GIVEN thêm provider/context/tone mới WHEN mở rộng THEN vẫn chỉ sửa một chỗ ở `src/shared/providers.ts` (giữ FR-E1/FR-F1, AC-004 không bị phá bởi CR này).
- **AC-045 (UI tiếng Việt)**: GIVEN các màn Settings/Translate WHEN hiển thị THEN toàn bộ copy bằng **tiếng Việt** từ **một module copy tập trung** (DJ1); không có chuỗi hardcode rải rác trái `language-conventions.md`; không hardcode hex (giữ `useTheme()`).

## Out of scope

- Tinh chỉnh tham số model (temperature, max tokens, top-p) — chỉ chọn model id.
- Ước lượng token/cost theo model (IDEA-3) — backlog.
- Đa ngôn ngữ UI đầy đủ (nhiều locale) — CR này chỉ đặt UI về tiếng Việt; i18n đa-locale để sau.
- Tự động sync model định kỳ/nền — chỉ sync khi user bấm.

## Approval gate

- ✅ **Decisions locked (DJ1–DJ8)** theo user duyệt 2026-07-29.
- AC-031…AC-045 là **immutable**.
- HARD-GATE: bàn giao `/tl` sau khi user xác nhận file này. TL có thể mở rộng `plan.md` hiện tại hoặc tạo `tasks/model-selection-sync/plan.md`.
