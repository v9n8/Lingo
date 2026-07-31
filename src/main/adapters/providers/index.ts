import type { Provider } from '@shared/providers'
import type { TranslationProvider } from './types'
import { geminiProvider } from './gemini'
import { openaiProvider } from './openai'

export const providerRegistry: Record<Provider, TranslationProvider> = {
  gemini: geminiProvider,
  openai: openaiProvider,
}

export type {
  TranslateCall,
  GrammarCall,
  ImageTranslateCall,
  ImageProviderResult,
  TranslationProvider,
  ProviderResult,
  ModelInfo,
} from './types'
export { ProviderError } from './types'
