import { afterEach, describe, expect, it, vi } from 'vitest'

const readText = vi.fn<[], string>(() => '')
vi.mock('electron', () => ({ clipboard: { readText: () => readText() } }))

import { clipboardSelectionSource } from './clipboard-selection-source'

afterEach(() => vi.clearAllMocks())

describe('clipboardSelectionSource (Epic H, v1)', () => {
  it('needs no permission (ensurePermission is a no-op)', () => {
    expect(() => clipboardSelectionSource.ensurePermission()).not.toThrow()
  })

  it('capture reads the clipboard text', () => {
    readText.mockReturnValue('hello')
    expect(clipboardSelectionSource.capture().text).toBe('hello')
  })

  it('AC-085: an empty clipboard yields empty text (the flow maps it to NO_SELECTION)', () => {
    readText.mockReturnValue('')
    expect(clipboardSelectionSource.capture().text).toBe('')
  })

  it('NFR-H8: restore is a no-op in v1 (nothing was overwritten)', () => {
    readText.mockReturnValue('x')
    expect(() => clipboardSelectionSource.capture().restore()).not.toThrow()
  })
})
