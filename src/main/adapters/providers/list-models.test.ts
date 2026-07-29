import { afterEach, describe, it, expect, vi } from 'vitest'
import { geminiProvider } from './gemini'
import { claudeProvider } from './claude'
import { openaiProvider } from './openai'
import { ProviderError } from './types'

function mockFetchOnce(payload: unknown, ok = true, status = 200): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok,
      status,
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    })),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('listModels — per-provider DJ3 filter + displayName (AC-031/042/DJ8)', () => {
  it('Gemini keeps generateContent models, strips the models/ prefix, and falls back to id', async () => {
    mockFetchOnce({
      models: [
        { name: 'models/gemini-1.5-flash', displayName: 'Gemini 1.5 Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] },
        { name: 'models/gemini-pro', supportedGenerationMethods: ['generateContent', 'countTokens'] },
      ],
    })
    const models = await geminiProvider.listModels('key')
    expect(models).toEqual([
      { id: 'gemini-1.5-flash', displayName: 'Gemini 1.5 Flash' },
      { id: 'gemini-pro', displayName: 'gemini-pro' },
    ])
  })

  it('OpenAI keeps only gpt- prefixed ids and uses the id as the display name', async () => {
    mockFetchOnce({ data: [{ id: 'gpt-4o-mini' }, { id: 'text-embedding-3-small' }, { id: 'gpt-4o' }] })
    const models = await openaiProvider.listModels('key')
    expect(models).toEqual([
      { id: 'gpt-4o-mini', displayName: 'gpt-4o-mini' },
      { id: 'gpt-4o', displayName: 'gpt-4o' },
    ])
  })

  it('Claude keeps every returned model and falls back to id when display_name is missing', async () => {
    mockFetchOnce({ data: [{ id: 'claude-opus-4-8', display_name: 'Claude Opus 4.8' }, { id: 'claude-x' }] })
    const models = await claudeProvider.listModels('key')
    expect(models).toEqual([
      { id: 'claude-opus-4-8', displayName: 'Claude Opus 4.8' },
      { id: 'claude-x', displayName: 'claude-x' },
    ])
  })

  it('AC-041: a non-ok list-models response throws a ProviderError (mapped to MODEL_SYNC_FAILED)', async () => {
    mockFetchOnce({ error: 'nope' }, false, 500)
    await expect(geminiProvider.listModels('key')).rejects.toBeInstanceOf(ProviderError)
  })
})
