import type { ErrorCode } from '@shared/ipc'
import type { ContextOption, ToneOption } from '@shared/providers'

// Single source of user-facing Vietnamese copy (DJ1, FR-L1, AC-045). No screen
// hardcodes strings; components read from COPY / the label helpers / ERROR_TEXT.
// UI default language = tiếng Việt (see .claude/rules/language-conventions.md).

export const COPY = {
  settings: {
    title: 'Cài đặt',
    defaultProviderLabel: 'Nhà cung cấp mặc định',
    defaultProviderHint:
      'Bản dịch dùng key của nhà cung cấp đang chọn. Key được lưu cục bộ ở tiến trình chính và không bao giờ gửi lên giao diện.',
    keysSuffix: 'API key',
    keysConfigured: (n: number): string => `${n} key đã cấu hình`,
    addKeyPlaceholder: 'Dán API key…',
    addButton: 'Thêm',
    removeKeyLabel: (label: string): string => `Xóa ${label}`,
    syncButton: 'Đồng bộ model',
    syncingButton: 'Đang đồng bộ…',
    needKeyToSync: 'Thêm key trước khi đồng bộ model.',
    modelsHeading: 'Model',
    toggleProviderLabel: (label: string): string => `Thu gọn/mở rộng cài đặt ${label}`,
    toggleModelsLabel: 'Thu gọn/mở rộng danh sách model',
    deleteModelLabel: (name: string): string => `Xóa model ${name}`,
    deleteModelConfirm: 'Xóa model?',
    deleteConfirmButton: 'Xóa',
    deleteCancelButton: 'Hủy',
    noModels: 'Chưa có model. Bấm "Đồng bộ model" để tải danh sách.',
    defaultModelLabel: 'Model mặc định',
    noDefaultOption: 'Chưa chọn',
    defaultsHeading: 'Mặc định chung',
    defaultContextLabel: 'Ngữ cảnh mặc định',
    defaultToneLabel: 'Giọng điệu mặc định',
    selectionHeading: 'Dịch ngoài app',
    selectionHint:
      'Sao chép (Cmd+C) đoạn cần dịch ở app khác rồi bấm phím tắt: bản dịch hiện ở popup nhỏ gần con trỏ.',
    shortcutLabel: 'Phím tắt',
    recordButton: 'Ghi phím tắt',
    recordingButton: 'Nhấn tổ hợp phím…',
    selectionFromLabel: 'Ngôn ngữ nguồn',
    selectionToLabel: 'Ngôn ngữ đích',
    selectionConsentHint: 'Cần bật tùy chọn gửi nội dung lên cloud ở trên để dùng dịch ngoài app.',
  },
  translate: {
    providerLabel: 'Nhà cung cấp',
    modelLabel: 'Model',
    textPlaceholder: 'Nhập nội dung cần dịch…',
    translateButton: 'Dịch',
    translatingButton: 'Đang dịch…',
    noKey: 'Chưa cấu hình API key — hãy thiết lập trong Cài đặt.',
    detectedLanguage: (code: string): string => `Ngôn ngữ nguồn phát hiện: ${code}`,
  },
  document: {
    title: 'Dịch tài liệu',
    pickButton: 'Chọn tệp…',
    pickedName: (name: string): string => `Tệp: ${name}`,
    sizeLabel: (kb: number): string => `${kb} KB`,
    supportedHint: 'Hỗ trợ tệp .txt và .md.',
    translateButton: 'Dịch tài liệu',
    translatingButton: 'Đang dịch tài liệu…',
    chunkCount: (n: number): string => `Đã dịch ${n} đoạn`,
    resultHeading: 'Bản dịch',
    saveButton: 'Lưu bản dịch…',
    saved: (name: string): string => `Đã lưu: ${name}`,
    noKey: 'Chưa cấu hình API key — hãy thiết lập trong Cài đặt.',
  },
  image: {
    title: 'Dịch ảnh',
    addButton: 'Thêm ảnh…',
    dropHint: 'Kéo-thả ảnh vào đây, hoặc bấm "Thêm ảnh…"',
    supportedHint: 'Hỗ trợ ảnh .png, .jpg, .jpeg, .webp (tối đa 5MB mỗi ảnh).',
    translateButton: 'Dịch ảnh',
    translatingButton: 'Đang dịch ảnh…',
    clearButton: 'Xóa tất cả',
    removeLabel: (name: string): string => `Xóa ${name}`,
    statusPending: 'Chờ xử lý',
    statusProcessing: 'Đang xử lý…',
    statusDone: 'Xong',
    statusError: 'Lỗi',
    sourceHint: 'Di chuột vào vùng dịch để xem văn bản gốc.',
    noRegions: 'Không phát hiện văn bản trong ảnh.',
    detectedLanguage: (code: string): string => `Ngôn ngữ nguồn phát hiện: ${code}`,
    noKey: 'Chưa cấu hình API key — hãy thiết lập trong Cài đặt.',
    consentBody: 'Ảnh sẽ được gửi tới nhà cung cấp dịch (cloud) để OCR và dịch. Bạn có đồng ý không?',
  },
  consent: {
    title: 'Đồng ý gửi dữ liệu lên cloud',
    body: 'Nội dung tài liệu sẽ được gửi tới nhà cung cấp dịch (cloud) để xử lý. Bạn có đồng ý không?',
    agreeButton: 'Đồng ý và tiếp tục',
    cancelButton: 'Hủy',
    settingsLabel: 'Cho phép gửi nội dung lên nhà cung cấp cloud',
    settingsHint: 'Bắt buộc để dịch tài liệu. Cờ này được lưu cục bộ, không phải secret.',
  },
  glossaryEditor: {
    heading: 'Thuật ngữ được bảo vệ (không dịch)',
    hint: 'Các thuật ngữ này được giữ nguyên khi dịch tài liệu.',
    addPlaceholder: 'Thêm thuật ngữ…',
    addButton: 'Thêm',
    removeLabel: (term: string): string => `Xóa ${term}`,
    empty: 'Chưa có thuật ngữ tự khai.',
  },
  popup: {
    loading: 'Đang dịch…',
    closeLabel: 'Đóng',
    errorHeading: 'Không dịch được',
    detectedLanguage: (code: string): string => `Ngôn ngữ nguồn: ${code}`,
  },
  meeting: {
    title: 'Phiên họp',
    listHeading: 'Phiên đã lưu',
    empty: 'Chưa có phiên họp nào được lưu.',
    pinLabel: 'Ghim',
    unpinLabel: 'Bỏ ghim',
    renameLabel: 'Đổi tên',
    renamePlaceholder: 'Tên phiên mới…',
    saveButton: 'Lưu',
    cancelButton: 'Hủy',
    summaryHeading: 'Tóm tắt',
    transcriptHeading: 'Nội dung song ngữ',
    noSummary: 'Chưa có tóm tắt.',
    noSelection: 'Chọn một phiên ở danh sách để xem chi tiết.',
    speakerFallback: 'Người nói',
    exportHeading: 'Xuất báo cáo',
    exportLangLabel: 'Ngôn ngữ báo cáo',
    exportButton: 'Xuất Markdown',
    exported: (name: string): string => `Đã xuất: ${name}`,
    consentHint: 'Cần bật tùy chọn gửi nội dung lên cloud trong Cài đặt để xuất báo cáo (cần dịch).',
  },
  grammar: {
    checkInputButton: 'Kiểm tra ngữ pháp (nhập)',
    checkOutputButton: 'Kiểm tra ngữ pháp (dịch)',
    checkingButton: 'Đang kiểm tra…',
    heading: 'Kết quả kiểm tra ngữ pháp',
    applyAllButton: 'Áp dụng tất cả',
    applyOneButton: 'Áp dụng',
    segmentLabel: 'Đoạn sai',
    suggestionLabel: 'Đề xuất',
    typeLabel: 'Loại lỗi',
    noIssues: 'Không phát hiện lỗi ngữ pháp.',
    segmentMissing: 'Đoạn này không còn trong nội dung ô.',
  },
} as const

// Context/tone VN labels keyed by id; falls back to the providers.ts label so a
// context/tone added there alone still renders (keeps AC-044's single source).
const CONTEXT_LABELS: Partial<Record<ContextOption['id'], string>> = {
  general: 'Tổng quát',
  it: 'CNTT / Kỹ thuật',
}
const TONE_LABELS: Partial<Record<ToneOption['id'], string>> = {
  neutral: 'Trung tính',
  polite: 'Lịch sự',
  apology: 'Xin lỗi',
  thanks: 'Cảm ơn',
}

export function contextLabel(option: ContextOption): string {
  return CONTEXT_LABELS[option.id] ?? option.label
}

export function toneLabel(option: ToneOption): string {
  return TONE_LABELS[option.id] ?? option.label
}

// Maps a stable error code (never the message string) to friendly VN text.
export const ERROR_TEXT: Record<ErrorCode, string> = {
  INVALID_INPUT: 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại nội dung.',
  MISSING_API_KEY: 'Chưa có API key. Hãy thêm key trong phần Cài đặt.',
  TRANSLATE_FAILED: 'Dịch thất bại. Kiểm tra kết nối và thử lại.',
  CONFIG_WRITE_FAILED: 'Không thể lưu cài đặt.',
  INVALID_PROVIDER: 'Nhà cung cấp không hợp lệ.',
  ALL_KEYS_EXHAUSTED: 'Tất cả API key của nhà cung cấp này đều không hợp lệ. Hãy thêm key mới trong Cài đặt.',
  PROVIDER_UNAVAILABLE: 'Nhà cung cấp tạm thời không khả dụng. Vui lòng thử lại sau.',
  MODEL_SYNC_FAILED: 'Không thể đồng bộ danh sách model. Kiểm tra key và kết nối rồi thử lại.',
  GRAMMAR_CHECK_FAILED: 'Kiểm tra ngữ pháp thất bại. Kiểm tra kết nối và thử lại.',
  UNSUPPORTED_FORMAT: 'Định dạng tệp chưa được hỗ trợ. Hãy chọn tệp .txt hoặc .md.',
  DOC_READ_FAILED: 'Không thể đọc hoặc ghi tệp tài liệu. Vui lòng thử lại.',
  DOC_TRANSLATE_FAILED: 'Dịch tài liệu thất bại. Kiểm tra kết nối và thử lại.',
  CLOUD_CONSENT_REQUIRED: 'Cần đồng ý gửi nội dung tài liệu lên nhà cung cấp cloud trước khi dịch.',
  IMAGE_TRANSLATE_FAILED: 'Dịch ảnh thất bại. Kiểm tra kết nối và thử lại.',
  UNSUPPORTED_IMAGE_FORMAT: 'Định dạng ảnh chưa được hỗ trợ. Hãy chọn ảnh .png, .jpg, .jpeg hoặc .webp.',
  NO_SELECTION: 'Không có văn bản được chọn. Hãy sao chép đoạn cần dịch rồi bấm phím tắt.',
  ACCESSIBILITY_PERMISSION_REQUIRED: 'Cần cấp quyền Trợ năng (Accessibility) để đọc vùng đang chọn.',
  SESSION_WRITE_FAILED: 'Không thể lưu phiên họp. Vui lòng thử lại.',
  SESSION_READ_FAILED: 'Không thể đọc phiên họp. Tệp có thể bị thiếu hoặc hỏng.',
  REPORT_EXPORT_FAILED: 'Xuất báo cáo thất bại. Kiểm tra kết nối và thử lại.',
}
