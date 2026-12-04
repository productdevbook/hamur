import { globals, httpURL, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface MixpanelInput {
  /** The project token. */
  token: string
  /** A proxy or a regional API: `https://api-eu.mixpanel.com`; sent as `api_host`. */
  apiHost?: string
}

export interface MixpanelApi {
  mixpanel: {
    track(event: string, properties?: Record<string, unknown>): void
    identify(distinctId: string): void
    reset(): void
    register(properties: Record<string, unknown>): void
    people: { set(properties: Record<string, unknown>): void }
    opt_in_tracking(): void
    opt_out_tracking(): void
  }
}

/** Mixpanel's `mixpanel-2-latest.min.js`; `mixpanel._i` holds the `init` call the script runs, as its snippet leaves it. */
const mixpanel: ScriptRegistryEntry<MixpanelInput, MixpanelApi> = {
  name: "mixpanel",
  schema: /* @__PURE__ */ inputSchema<MixpanelInput>({
    token: {
      required: true,
      check: (value) => matching(value, /^[0-9a-f]{32}$/i, "a project token (32 hexadecimal characters)"),
    },
    apiHost: { check: httpURL },
  }),
  script: () => ({ src: "https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js", crossorigin: false }),
  setup({ token, apiHost }, window) {
    const page = globals(window)
    const stub: unknown[] & { _i?: unknown[]; __SV?: number } = (page.mixpanel ??= [])
    if (stub.__SV) return
    stub._i = [[token, apiHost === undefined ? {} : { api_host: apiHost.replace(/\/+$/, "") }, "mixpanel"]]
    stub.__SV = 1.2
  },
  use() {
    const instance = globals(window).mixpanel
    return instance && typeof instance.track === "function" && !Array.isArray(instance)
      ? { mixpanel: instance }
      : undefined
  },
  trigger: "client",
  hosts: ["cdn.mxpnl.com", "api-js.mixpanel.com"],
  bundle: true,
  proxy: {
    vendor: "mixpanel",
    upstream: ["https://api-js.mixpanel.com"],
    privacy: { ip: true, userAgent: true, language: true, screen: true, timezone: true, hardware: true },
    params: {},
  },
}

export default mixpanel
