import { followHotUpdates, skipUnchangedModules } from "./hot-updates.ts"

/** How long a page waits for Bun's update after it was told its bundle is stale: the update and the answer come on two sockets. */
export const STALE_GRACE_MS = 2000

/** Reloads the page when the server calls its bundle stale and no update came, `graceMs` after the answer. */
export function reloadWhenStale(
  socket: Pick<WebSocket, "addEventListener">,
  updated: () => boolean,
  reload: () => void = () => location.reload(),
  graceMs = STALE_GRACE_MS,
): void {
  socket.addEventListener("message", ({ data }) => {
    if (data !== '{"type":"stale"}' || updated()) return
    setTimeout(() => updated() || reload(), graceMs)
  })
}

let edited = false

/** Dev only: whether a hot update changed the page's code since the document loaded. */
export const editedSinceLoad = (): boolean => edited

/**
 * Dev only: reloads the page when it runs an older client bundle than the server has. Bun sends an update only to the pages
 * connected when it bundled it, so a page misses a save made while it starts.
 */
export function checkClientBundle(socket: WebSocket): void {
  const script = [...document.scripts].find(({ src }) => src.includes("/_bun/client/"))?.src
  if (!script) return
  skipUnchangedModules(fetch(script).then((response) => (response.ok ? response.text() : "")))
  // Not in the client entry: Bun disposes a module that accepts itself twice, which throws when it has an `on` handler.
  const hot = followHotUpdates()
  if (import.meta.hot) import.meta.hot.on("bun:beforeUpdate", () => void (edited ||= !hot.idle()))
  const check = () => socket.send(JSON.stringify({ type: "bundle", script: new URL(script).pathname }))
  socket.addEventListener("open", check, { once: true })
  // The reload socket can open and finish its check before Bun subscribes this document.
  // A save between the two reaches only the server. Once a real hot update arrives the
  // document's original script URL no longer describes the code it runs.
  socket.addEventListener("message", ({ data }) => {
    if (!edited && data === '{"type":"status","state":"ok"}') check()
  })
  reloadWhenStale(socket, editedSinceLoad)
}
