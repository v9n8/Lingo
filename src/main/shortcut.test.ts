import { beforeEach, describe, expect, it, vi } from 'vitest'

// Track registrations; a combo in `taken` fails to register (OS/global conflict).
// Hoisted so the (hoisted) vi.mock factory can reference these safely.
const { register, unregister, registered, taken } = vi.hoisted(() => {
  const registered = new Set<string>()
  const taken = new Set<string>()
  return {
    registered,
    taken,
    register: vi.fn((accel: string) => {
      if (taken.has(accel)) return false
      registered.add(accel)
      return true
    }),
    unregister: vi.fn((accel: string) => registered.delete(accel)),
  }
})

vi.mock('electron', () => ({
  globalShortcut: { register, unregister },
  clipboard: { readText: () => '' },
  app: { getPath: () => '/tmp' },
}))
vi.mock('./popup-window', () => ({ showPopupNearCursor: vi.fn(), updatePopup: vi.fn() }))
vi.mock('./services/translate', () => ({ translate: vi.fn() }))

import { isValidAccelerator, registerSelectionShortcut, reregister } from './shortcut'

beforeEach(() => {
  registered.clear()
  taken.clear()
  vi.clearAllMocks()
})

describe('isValidAccelerator (invariant 3)', () => {
  it('accepts modifier+key combos', () => {
    expect(isValidAccelerator('Control+Shift+T')).toBe(true)
    expect(isValidAccelerator('CommandOrControl+Alt+F5')).toBe(true)
    expect(isValidAccelerator('Alt+Space')).toBe(true)
  })

  it('rejects bare keys, empty strings and junk', () => {
    expect(isValidAccelerator('T')).toBe(false)
    expect(isValidAccelerator('')).toBe(false)
    expect(isValidAccelerator('Control+')).toBe(false)
    expect(isValidAccelerator('rm -rf; Control+T')).toBe(false)
    expect(isValidAccelerator('Ctrl+Shift+TT')).toBe(false)
  })
})

describe('reregister (AC-086)', () => {
  it('registers a valid accelerator at startup', () => {
    expect(registerSelectionShortcut('Control+Shift+T')).toBe(true)
    expect(register).toHaveBeenCalledWith('Control+Shift+T', expect.any(Function))
  })

  it('an invalid accelerator is rejected without touching globalShortcut', () => {
    expect(registerSelectionShortcut('nonsense')).toBe(false)
    expect(register).not.toHaveBeenCalled()
  })

  it('swaps the old binding for a new valid one', () => {
    registerSelectionShortcut('Control+Shift+T')
    expect(reregister('Alt+Shift+D')).toBe(true)
    expect(unregister).toHaveBeenCalledWith('Control+Shift+T')
    expect(registered.has('Alt+Shift+D')).toBe(true)
    expect(registered.has('Control+Shift+T')).toBe(false)
  })

  it('keeps the old binding when the new combo is taken (register returns false)', () => {
    registerSelectionShortcut('Control+Shift+T')
    taken.add('Alt+Shift+D')
    expect(reregister('Alt+Shift+D')).toBe(false)
    // old restored — the previously-working combo re-registers fine
    expect(registered.has('Alt+Shift+D')).toBe(false)
    expect(registered.has('Control+Shift+T')).toBe(true)
  })

  it('rejects an invalid new accelerator and never unregisters the old one', () => {
    registerSelectionShortcut('Control+Shift+T')
    vi.clearAllMocks()
    expect(reregister('bogus')).toBe(false)
    expect(unregister).not.toHaveBeenCalled()
  })
})
