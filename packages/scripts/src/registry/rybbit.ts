import { globals, httpURL, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface RybbitInput {
  /** The site's id. */
  siteId: string | number
  /** A self-hosted instance; default `https://app.rybbit.io`. */
  host?: string
}

export interface RybbitApi {
  rybbit: {
    pageview(): void
    event(name: string, properties?: Record<string, unknown>): void
    identify(userId: string): void
    clearUserId(): void
  }
}

/** Rybbit's `api/script.js` with `data-site-id`; it has no queue, so calls wait in the script proxy. */
const rybbit: ScriptRegistryEntry<RybbitInput, RybbitApi> = {
  name: "rybbit",
  schema: /* @__PURE__ */ inputSchema<RybbitInput>({
    siteId: {
      required: true,
      check: (value) =>
        typeof value === "number"
          ? Number.isSafeInteger(value) && value > 0
            ? undefined
            : `${value} is not a site id`
          : matching(value, /^[\w-]+$/, "a site id"),
    },
    host: { check: httpURL },
  }),
  script: ({ siteId, host = "https://app.rybbit.io" }) => ({
    src: `${host.replace(/\/+$/, "")}/api/script.js`,
    defer: true,
    crossorigin: false,
    "data-site-id": String(siteId),
  }),
  use() {
    const rybbit = globals(window).rybbit
    return rybbit ? { rybbit } : undefined
  },
  trigger: "client",
  hosts: ["app.rybbit.io"],
}

export default rybbit
