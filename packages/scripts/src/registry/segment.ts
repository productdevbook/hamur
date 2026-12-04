import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface SegmentInput {
  /** The source's write key. */
  writeKey: string
}

export interface SegmentApi {
  analytics: {
    track(event: string, properties?: Record<string, unknown>): void
    page(name?: string, properties?: Record<string, unknown>): void
    identify(userId: string, traits?: Record<string, unknown>): void
    group(groupId: string, traits?: Record<string, unknown>): void
    alias(userId: string, previousId?: string): void
    reset(): void
  }
}

/** `analytics.min.js` of the write key from Segment's CDN; `window.analytics` is the queue its snippet leaves, with a first `page` call. */
const segment: ScriptRegistryEntry<SegmentInput, SegmentApi> = {
  name: "segment",
  schema: /* @__PURE__ */ inputSchema<SegmentInput>({
    writeKey: { required: true, check: (value) => matching(value, /^[\w-]+$/, "a write key") },
  }),
  script: ({ writeKey }) => ({
    src: `https://cdn.segment.com/analytics.js/v1/${encodeURIComponent(writeKey)}/analytics.min.js`,
    crossorigin: false,
  }),
  setup({ writeKey }, window) {
    const page = globals(window)
    const analytics: unknown[] & { invoked?: boolean; _writeKey?: string } = (page.analytics ??= [])
    if (analytics.invoked) return
    analytics.invoked = true
    analytics._writeKey = writeKey
    analytics.push(["page"])
  },
  use() {
    const analytics = globals(window).analytics
    return analytics && !Array.isArray(analytics) ? { analytics } : undefined
  },
  trigger: "client",
  hosts: ["cdn.segment.com", "api.segment.io", "cdn-settings.segment.com"],
  bundle: true,
}

export default segment
