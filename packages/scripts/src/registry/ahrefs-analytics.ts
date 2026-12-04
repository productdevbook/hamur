import { inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface AhrefsAnalyticsInput {
  /** The project's key from Ahrefs Web Analytics. */
  key: string
}

export type AhrefsAnalyticsApi = Record<string, never>

/** Ahrefs Web Analytics' `analytics.js` with `data-key`; it has no page API. */
const ahrefsAnalytics: ScriptRegistryEntry<AhrefsAnalyticsInput, AhrefsAnalyticsApi> = {
  name: "ahrefsAnalytics",
  schema: /* @__PURE__ */ inputSchema<AhrefsAnalyticsInput>({
    key: { required: true, check: (value) => matching(value, /^[A-Za-z0-9+/=_-]+$/, "an Ahrefs analytics key") },
  }),
  script: ({ key }) => ({ src: "https://analytics.ahrefs.com/analytics.js", crossorigin: false, "data-key": key }),
  use: () => undefined,
  trigger: "client",
  hosts: ["analytics.ahrefs.com"],
}

export default ahrefsAnalytics
