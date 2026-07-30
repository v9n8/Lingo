import { registerTranslateIpc } from './translate'
import { registerSettingsIpc } from './settings'
import { registerGrammarIpc } from './grammar'

/** Register every allowlisted IPC handler exactly once, at app startup. */
export function registerIpc(): void {
  registerTranslateIpc()
  registerSettingsIpc()
  registerGrammarIpc()
}
