import { registerTranslateIpc } from './translate'
import { registerSettingsIpc } from './settings'
import { registerGrammarIpc } from './grammar'
import { registerDocumentIpc } from './document'
import { registerGlossaryIpc } from './glossary'
import { registerImageIpc } from './image'
import { registerMeetingIpc } from './meeting'

/** Register every allowlisted IPC handler exactly once, at app startup. */
export function registerIpc(): void {
  registerTranslateIpc()
  registerSettingsIpc()
  registerGrammarIpc()
  registerDocumentIpc()
  registerGlossaryIpc()
  registerImageIpc()
  registerMeetingIpc()
}
