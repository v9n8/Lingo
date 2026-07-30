import { describe, it, expect } from 'vitest'
import { buildGrammarPrompt, buildTranslatePrompt, parseGrammarReply, parseProviderReply } from './prompt'

describe('buildTranslatePrompt (AC-002 — context + tone reach the provider)', () => {
  it('embeds the selected context and tone labels', () => {
    const prompt = buildTranslatePrompt({
      text: 'thanks a lot',
      from: 'auto',
      to: 'vi',
      context: 'it',
      tone: 'polite',
      model: 'gemini-flash-latest',
    })
    expect(prompt).toContain('IT / Technical')
    expect(prompt).toContain('Polite')
    expect(prompt).toContain('auto-detect the source language')
    expect(prompt).toContain('thanks a lot')
  })

  it('names an explicit source language when not auto', () => {
    const prompt = buildTranslatePrompt({ text: 'hi', from: 'en', to: 'vi', context: 'general', tone: 'neutral', model: 'gemini-flash-latest' })
    expect(prompt).toContain('source language "en"')
  })
})

describe('parseProviderReply', () => {
  it('parses a plain JSON reply', () => {
    expect(parseProviderReply('{"translated":"xin chào","detectedLanguage":"en"}')).toEqual({
      translated: 'xin chào',
      detectedLanguage: 'en',
    })
  })

  it('strips markdown fences before parsing', () => {
    const raw = '```json\n{"translated":"bonjour","detectedLanguage":null}\n```'
    expect(parseProviderReply(raw)).toEqual({ translated: 'bonjour', detectedLanguage: null })
  })

  it('throws on a malformed shape (no eval fallback)', () => {
    expect(() => parseProviderReply('not json')).toThrow()
    expect(() => parseProviderReply('{"detectedLanguage":"en"}')).toThrow()
  })
})

describe('buildGrammarPrompt (context + tone + DI-4 language self-detection)', () => {
  it('embeds context/tone and asks the provider to detect the language itself', () => {
    const prompt = buildGrammarPrompt({ text: 'i has a apple', context: 'it', tone: 'polite', model: 'gemini-flash-latest' })
    expect(prompt).toContain('IT / Technical')
    expect(prompt).toContain('Polite')
    expect(prompt).toContain('Detect the language of the user text yourself')
    expect(prompt).toContain('i has a apple')
  })
})

describe('parseGrammarReply (AC-056)', () => {
  it('parses correctedText + issues with optional explanation/type', () => {
    const raw = JSON.stringify({
      correctedText: 'I have an apple',
      issues: [{ segment: 'i has a apple', suggestion: 'I have an apple', explanation: 'subject-verb', type: 'grammar' }],
    })
    expect(parseGrammarReply(raw)).toEqual({
      correctedText: 'I have an apple',
      issues: [{ segment: 'i has a apple', suggestion: 'I have an apple', explanation: 'subject-verb', type: 'grammar' }],
    })
  })

  it('strips markdown fences before parsing', () => {
    const raw = '```json\n{"correctedText":"ok","issues":[]}\n```'
    expect(parseGrammarReply(raw)).toEqual({ correctedText: 'ok', issues: [] })
  })

  it('DI-6: keeps a minimal issue when explanation/type are absent', () => {
    const raw = JSON.stringify({ correctedText: 'x', issues: [{ segment: 'a', suggestion: 'b' }] })
    expect(parseGrammarReply(raw)).toEqual({ correctedText: 'x', issues: [{ segment: 'a', suggestion: 'b' }] })
  })

  it('drops malformed issues but keeps well-formed ones', () => {
    const raw = JSON.stringify({ correctedText: 'x', issues: [{ segment: 'a' }, { segment: 'b', suggestion: 'c' }] })
    expect(parseGrammarReply(raw)).toEqual({ correctedText: 'x', issues: [{ segment: 'b', suggestion: 'c' }] })
  })

  it('throws on missing correctedText or non-array issues (→ GRAMMAR_CHECK_FAILED)', () => {
    expect(() => parseGrammarReply('not json')).toThrow()
    expect(() => parseGrammarReply('{"issues":[]}')).toThrow()
    expect(() => parseGrammarReply('{"correctedText":"x","issues":"nope"}')).toThrow()
  })
})
