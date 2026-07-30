import { describe, it, expect } from 'vitest'
import { useGrammarCheck } from './use-grammar-check'

describe('useGrammarCheck — apply logic (AC-048, AC-049, D2)', () => {
  it('AC-048: applyAll returns the whole-box corrected text', () => {
    const g = useGrammarCheck()
    g.result.value = { correctedText: 'I have an apple.', issues: [] }
    expect(g.applyAll()).toBe('I have an apple.')
  })

  it('applyAll returns null before any result', () => {
    const g = useGrammarCheck()
    expect(g.applyAll()).toBeNull()
  })

  it('AC-049: applyOne replaces only the first occurrence of the segment', () => {
    const g = useGrammarCheck()
    const text = 'teh cat sat on teh mat'
    const next = g.applyOne({ segment: 'teh', suggestion: 'the' }, text)
    expect(next).toBe('the cat sat on teh mat')
  })

  it('applyOne inserts a suggestion containing $ literally', () => {
    const g = useGrammarCheck()
    const next = g.applyOne({ segment: 'PRICE', suggestion: '$5' }, 'costs PRICE today')
    expect(next).toBe('costs $5 today')
  })

  it('D2: applyOne leaves text unchanged when the segment is absent', () => {
    const g = useGrammarCheck()
    const text = 'nothing to fix here'
    expect(g.applyOne({ segment: 'missing', suggestion: 'x' }, text)).toBe(text)
  })

  it('D2: hasSegment reports whether the segment is still present (drives Apply disable)', () => {
    const g = useGrammarCheck()
    expect(g.hasSegment({ segment: 'teh', suggestion: 'the' }, 'teh cat')).toBe(true)
    expect(g.hasSegment({ segment: 'teh', suggestion: 'the' }, 'the cat')).toBe(false)
  })

  it('reset clears state', () => {
    const g = useGrammarCheck()
    g.result.value = { correctedText: 'x', issues: [{ segment: 'a', suggestion: 'b' }] }
    g.issues.value = [{ segment: 'a', suggestion: 'b' }]
    g.error.value = 'boom'
    g.reset()
    expect(g.result.value).toBeNull()
    expect(g.issues.value).toEqual([])
    expect(g.error.value).toBeNull()
  })
})
