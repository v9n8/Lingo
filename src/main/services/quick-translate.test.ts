import { describe, expect, it, vi } from 'vitest'
import type { Result, TranslateData, TranslateRequest } from '@shared/ipc'
import { runQuickTranslate } from './quick-translate'
import type { QuickTranslateStore } from './quick-translate'
import { AccessibilityPermissionError } from './selection/selection-source'
import type { SelectionSource } from './selection/selection-source'

const ok: Result<TranslateData> = {
  ok: true,
  data: { translated: 'xin chào', from: 'auto', to: 'vi', detectedLanguage: 'en' },
}

function makeStore(overrides: Partial<QuickTranslateStore> = {}): QuickTranslateStore {
  return {
    getConsent: () => true,
    getSelectionLangs: () => ({ from: 'auto', to: 'vi' }),
    getDefaults: () => ({ context: 'general', tone: 'neutral' }),
    getActiveProvider: () => 'gemini',
    getPreferredModel: () => 'gemini-flash-latest',
    ...overrides,
  }
}

function sourceOf(text: string, restore = () => {}): SelectionSource {
  return { ensurePermission: () => {}, capture: () => ({ text, restore }) }
}

describe('runQuickTranslate (Epic H)', () => {
  it('AC-084: builds a TranslateRequest from persisted langs/defaults and delegates', async () => {
    const translateFn = vi.fn<(req: TranslateRequest) => Promise<Result<TranslateData>>>(() => Promise.resolve(ok))
    const res = await runQuickTranslate(sourceOf('  hello  '), translateFn, makeStore())
    expect(res).toEqual(ok)
    const req = translateFn.mock.calls[0][0]
    expect(req).toEqual({
      text: 'hello', // trimmed
      from: 'auto',
      to: 'vi',
      context: 'general',
      tone: 'neutral',
      provider: 'gemini',
      model: 'gemini-flash-latest',
    })
  })

  it('AC-085: empty/whitespace selection returns NO_SELECTION and never calls the provider', async () => {
    const translateFn = vi.fn(async (): Promise<Result<TranslateData>> => ok)
    const res = await runQuickTranslate(sourceOf('   '), translateFn, makeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('NO_SELECTION')
    expect(translateFn).not.toHaveBeenCalled()
  })

  it('AC-089: consent off returns CLOUD_CONSENT_REQUIRED before any egress', async () => {
    const translateFn = vi.fn(async (): Promise<Result<TranslateData>> => ok)
    const res = await runQuickTranslate(sourceOf('hello'), translateFn, makeStore({ getConsent: () => false }))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('CLOUD_CONSENT_REQUIRED')
    expect(translateFn).not.toHaveBeenCalled()
  })

  it('rejects an over-long selection with INVALID_INPUT and no provider call', async () => {
    const translateFn = vi.fn(async (): Promise<Result<TranslateData>> => ok)
    const res = await runQuickTranslate(sourceOf('a'.repeat(5001)), translateFn, makeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(translateFn).not.toHaveBeenCalled()
  })

  it('AC-088: a blocked source maps to ACCESSIBILITY_PERMISSION_REQUIRED, no capture/egress', async () => {
    const translateFn = vi.fn(async (): Promise<Result<TranslateData>> => ok)
    const capture = vi.fn()
    const blocked: SelectionSource = {
      ensurePermission: () => {
        throw new AccessibilityPermissionError()
      },
      capture,
    }
    const res = await runQuickTranslate(blocked, translateFn, makeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('ACCESSIBILITY_PERMISSION_REQUIRED')
    expect(capture).not.toHaveBeenCalled()
    expect(translateFn).not.toHaveBeenCalled()
  })

  it('NFR-H8: restore always runs, even on the NO_SELECTION path', async () => {
    const restore = vi.fn()
    const translateFn = vi.fn(async (): Promise<Result<TranslateData>> => ok)
    await runQuickTranslate(sourceOf('', restore), translateFn, makeStore())
    expect(restore).toHaveBeenCalledTimes(1)
  })
})
