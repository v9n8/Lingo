import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { POPUP_CLOSE, POPUP_STATE } from '@shared/popup-ipc'
import type { PopupApi, PopupState } from '@shared/ipc'

// Dedicated, least-privilege bridge for the result popup (security.md invariant 2).
// It exposes ONLY these two operations over two fixed channels — never raw
// ipcRenderer, never a generic invoke, and never the key-mutating `window.api`.
const popupApi: PopupApi = {
  onPopupState(cb: (state: PopupState) => void) {
    const handler = (_e: IpcRendererEvent, state: PopupState): void => cb(state)
    ipcRenderer.on(POPUP_STATE, handler)
    return () => ipcRenderer.removeListener(POPUP_STATE, handler)
  },
  closePopup() {
    ipcRenderer.send(POPUP_CLOSE)
  },
}

contextBridge.exposeInMainWorld('popupApi', popupApi)
