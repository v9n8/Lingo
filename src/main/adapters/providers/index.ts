import type { Provider } from '@shared/providers'
import type { TranslationProvider } from './types'
import { geminiProvider } from './gemini'
import { claudeProvider } from './claude'
import { openaiProvider } from './openai'

export const providerRegistry: Record<Provider, TranslationProvider> = {
  gemini: geminiProvider,
  claude: claudeProvider,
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
