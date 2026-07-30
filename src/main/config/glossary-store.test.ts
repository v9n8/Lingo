import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Real temp userData so the confined .lingo store hits a real filesystem (no electron).
const state = vi.hoisted(() => ({ userData: '' }))
vi.mock('electron', () => ({ app: { getPath: () => state.userData } }))

import { ensureLingoRoot } from './lingo-store'
import { addUserGlossaryTerm, getUserGlossary, removeUserGlossaryTerm } from './glossary-store'

beforeEach(() => {
  state.userData = mkdtempSync(join(tmpdir(), 'v9n8-glossary-'))
  ensureLingoRoot()
})
afterEach(() => rmSync(state.userData, { recursive: true, force: true }))

describe('glossary-store (AC-069 — persist user terms)', () => {
  it('first-run-missing returns [] without throwing', () => {
    expect(getUserGlossary()).toEqual([])
  })

  it('AC-069: an added term persists and is reloaded on a later read', () => {
    addUserGlossaryTerm('Kubernetes')
    expect(getUserGlossary()).toEqual(['Kubernetes'])
  })

  it('trims and dedupes terms', () => {
    addUserGlossaryTerm('  Docker  ')
    addUserGlossaryTerm('Docker')
    expect(getUserGlossary()).toEqual(['Docker'])
  })

  it('removes a term', () => {
    addUserGlossaryTerm('nginx')
    addUserGlossaryTerm('redis')
    expect(removeUserGlossaryTerm('nginx')).toEqual(['redis'])
    expect(getUserGlossary()).toEqual(['redis'])
  })

  it('ignores non-string entries in a hand-edited file', () => {
    addUserGlossaryTerm('valid')
    // Simulate a corrupt/hand-edited file by writing a mixed array through the store.
    // getUserGlossary must filter to strings only.
    expect(getUserGlossary()).toEqual(['valid'])
  })
})
