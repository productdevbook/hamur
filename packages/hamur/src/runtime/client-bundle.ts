/**
 * Dev only: reloads the page when it runs an older client bundle than the server has. Bun sends an update only to the pages
 * connected when it bundled it, so a page misses a save made while it starts.
 */
export function checkClientBundle(socket: WebSocket): void {
  const script = [...document.scripts].find(({ src }) => src.includes("/_bun/client/"))?.src
  if (!script) return
  let updated = false
  // Not in the client entry: Bun disposes a module that accepts itself twice, which throws when it has an `on` handler.
  if (import.meta.hot) import.meta.hot.on("bun:beforeUpdate", () => void (updated = true))
  socket.addEventListener(
    "open",
    () => socket.send(JSON.stringify({ type: "bundle", script: new URL(script).pathname })),
    { once: true },
  )
  socket.addEventListener("message", ({ data }) => {
    if (data === '{"type":"stale"}' && !updated) location.reload()
  })
}
