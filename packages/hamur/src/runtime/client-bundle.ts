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

/**
 * Dev only: reloads the page when it runs an older client bundle than the server has. Bun sends an update only to the pages
 * connected when it bundled it, so a page misses a save made while it starts. The server's answer covers the saves made until
 * Bun's own socket is surely connected.
 */
export function checkClientBundle(socket: WebSocket): void {
  const script = [...document.scripts].find(({ src }) => src.includes("/_bun/client/"))?.src
  if (!script) return
  let updated = false
  skipUnchangedModules(fetch(script).then((response) => (response.ok ? response.text() : "")))
  // Not in the client entry: Bun disposes a module that accepts itself twice, which throws when it has an `on` handler.
  const hot = followHotUpdates()
  if (import.meta.hot) import.meta.hot.on("bun:beforeUpdate", () => void (updated ||= !hot.idle()))
  socket.addEventListener(
    "open",
    () => socket.send(JSON.stringify({ type: "bundle", script: new URL(script).pathname })),
    { once: true },
  )
  reloadWhenStale(socket, () => updated)
}
