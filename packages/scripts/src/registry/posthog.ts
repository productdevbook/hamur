import { globals, httpURL, inputSchema, oneOf, record, text } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface PosthogInput {
  /** The project's API key, `phc_…`. */
  apiKey: string
  /** The cloud region; default `"us"`. */
  region?: "us" | "eu"
  /** A reverse proxy or a self-hosted instance; wins over `region`. */
  apiHost?: string
  /** More options of `posthog.init`. */
  config?: Record<string, unknown>
}

export interface PosthogApi {
  posthog: {
    capture(event: string, properties?: Record<string, unknown>): void
    identify(distinctId: string, properties?: Record<string, unknown>): void
    reset(): void
    register(properties: Record<string, unknown>): void
    isFeatureEnabled(flag: string): boolean | undefined
    getFeatureFlag(flag: string): boolean | string | undefined
    opt_in_capturing(): void
    opt_out_capturing(): void
  }
}

const apiHostOf = ({ region = "us", apiHost }: PosthogInput): string =>
  (apiHost ?? `https://${region}.i.posthog.com`).replace(/\/+$/, "")

/** PostHog's `array.js`, loaded the way its snippet does: `posthog._i` holds the `init` call the script runs; the proxy queues the rest. */
const posthog: ScriptRegistryEntry<PosthogInput, PosthogApi> = {
  name: "posthog",
  schema: /* @__PURE__ */ inputSchema<PosthogInput>({
    apiKey: { required: true, check: text },
    region: { check: (value) => oneOf(value, ["us", "eu"]) },
    apiHost: { check: httpURL },
    config: { check: record },
  }),
  script: (input) => ({
    src: `${apiHostOf(input).replace(".i.posthog.com", "-assets.i.posthog.com")}/static/array.js`,
  }),
  setup(input, window) {
    const page = globals(window)
    const stub: unknown[] & { _i?: unknown[]; __SV?: number } = (page.posthog ??= [])
    if (stub.__SV) return
    stub._i = [[input.apiKey, { ...input.config, api_host: apiHostOf(input) }, "posthog"]]
    stub.__SV = 1
  },
  use() {
    const instance = globals(window).posthog
    return instance && typeof instance.capture === "function" && !Array.isArray(instance)
      ? { posthog: instance }
      : undefined
  },
  trigger: "client",
  hosts: ["us.i.posthog.com", "us-assets.i.posthog.com", "eu.i.posthog.com", "eu-assets.i.posthog.com"],
}

export default posthog
