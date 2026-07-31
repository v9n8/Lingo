// Popup IPC channel names — kept in their OWN module, deliberately NOT part of
// (nor re-exported from) `./ipc`. The result popup uses a dedicated, sandboxed,
// least-privilege preload (security.md invariant 2). If it shared a runtime
// import with the main-window preload, Rollup would hoist the shared code into a
// chunk that a sandboxed preload cannot require() — which crashes the preload and
// leaves `window.api` undefined. Isolating these two constants keeps the two
// preload entries' module graphs disjoint so each bundles as one self-contained file.
export const POPUP_STATE = 'popup:state' // FR-H4 — main → popup, one-way state push
export const POPUP_CLOSE = 'popup:close' // FR-H5 — popup → main, request-close
