import { snapshotHydration } from "hamur/adapter/dev"
import { devHydration } from "./hydration.ts"

// @solidjs/web throws it when the client renders a node the server markup lacks and has no template (getNextElement).
const MISMATCH = "Hydration Mismatch. Unable to find DOM nodes for hydration key"
// With a template it only warns and creates the element detached, so the page keeps the server's markup (web.dev.js).
const MISS = "Hydration key miss for "

/** Solid keeps the server's text and attributes while it hydrates, so only the nodes it cannot find are reported. */
devHydration.watch = (root) => {
  const snapshot = snapshotHydration(root)
  let signalled = false
  let missed = false
  let finished = false
  const warn = console.warn
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].startsWith(MISS)) missed = true
    warn.apply(console, args)
  }
  const settle = () => {
    if (!signalled || !finished) return
    signalled = false
    snapshot.compare(undefined, undefined, true)
  }
  return {
    failed(error) {
      if (!(error instanceof Error) || !error.message.startsWith(MISMATCH)) return
      signalled = true
      settle()
    },
    done(remount) {
      console.warn = warn
      finished = true
      if (missed) {
        remount()
        signalled = true
      }
      settle()
    },
  }
}
