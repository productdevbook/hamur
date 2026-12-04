import { snapshotHydration } from "hamur/adapter/dev"
import { devHydration } from "./hydration.ts"

// @vue/runtime-core 3.5 prints each hydration warning so: "[Vue warn]: Hydration text content mismatch on", <element>, …, " at <Name", …
const MISMATCH = "[Vue warn]: Hydration "
const TRACE = /^\s*at <([^\s>]+)/

/**
 * Vue hands the differing element to `console.warn` only: `app.config.warnHandler` gets it as a string. So `console.warn` is
 * watched while the root hydrates, and Vue prints its warnings itself as before.
 */
devHydration.watch = (root) => {
  const snapshot = snapshotHydration(root)
  const warn = console.warn
  let signalled = false
  let component: string | undefined
  let node: Element | undefined
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].startsWith(MISMATCH)) {
      signalled = true
      node ??= args.find((arg): arg is Element => typeof Element !== "undefined" && arg instanceof Element)
      for (const arg of args) {
        const name = typeof arg === "string" ? TRACE.exec(arg)?.[1] : undefined
        if (name) {
          component ??= name
          break
        }
      }
    }
    warn.apply(console, args)
  }
  return {
    done() {
      console.warn = warn
      if (signalled) snapshot.compare(component, undefined, true, node)
    },
  }
}
