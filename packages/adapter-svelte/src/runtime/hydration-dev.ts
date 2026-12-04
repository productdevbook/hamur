import { snapshotHydration } from "hamur/adapter/dev"
import { devHydration } from "./hydration.ts"

// svelte 5.57's `hydration_mismatch` warning (internal/client/warnings.js), printed when it gives up and mounts the root anew.
const MISMATCH = "hydration_mismatch"

/** Svelte rewrites a text that differs without a warning, so the DOM after is compared either way; the warning marks a failed root. */
devHydration.watch = (root) => {
  const snapshot = snapshotHydration(root)
  const warn = console.warn
  let signalled = false
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes(MISMATCH)) signalled = true
    warn.apply(console, args)
  }
  return {
    done() {
      console.warn = warn
      snapshot.compare(undefined, undefined, signalled)
    },
  }
}
