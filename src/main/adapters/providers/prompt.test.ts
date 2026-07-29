import { describe, it, expect } from 'vitest'
import { buildTranslatePrompt, parseProviderReply } from './prompt'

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
