import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The overlay takes its checkout URL from the link or from `LemonSqueezy.Url.Open(url)`. */
export type LemonSqueezyInput = Record<string, never>

export interface LemonSqueezyApi {
  createLemonSqueezy(): void
  LemonSqueezy: {
    Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
    Refresh(): void
    Url: { Open(url: string): void; Close(): void }
  }
}

/** `lemon.js`; once loaded, `createLemonSqueezy()` runs, which makes `window.LemonSqueezy` and wires the `lemonsqueezy-button` links. */
const lemonSqueezy: ScriptRegistryEntry<LemonSqueezyInput, LemonSqueezyApi> = {
  name: "lemonSqueezy",
  schema: /* @__PURE__ */ inputSchema<LemonSqueezyInput>({}),
  script: () => ({ src: "https://assets.lemonsqueezy.com/lemon.js", defer: true, crossorigin: false }),
  use() {
    const page = globals(window)
    if (typeof page.createLemonSqueezy !== "function") return undefined
    if (!page.LemonSqueezy) page.createLemonSqueezy()
    return page.LemonSqueezy
      ? { createLemonSqueezy: page.createLemonSqueezy, LemonSqueezy: page.LemonSqueezy }
      : undefined
  },
  trigger: "manual",
  hosts: ["assets.lemonsqueezy.com", "app.lemonsqueezy.com"],
}

export default lemonSqueezy
