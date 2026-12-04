import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface TawkInput {
  /** The property id of the widget's embed code. */
  propertyId: string
  /** The widget id of the embed code; `default` for the first widget. */
  widgetId: string
}

export interface TawkApi {
  Tawk_API: {
    maximize(): void
    minimize(): void
    toggle(): void
    popup(): void
    showWidget(): void
    hideWidget(): void
    toggleVisibility(): void
    setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
    addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
    onLoad?: () => void
  }
}

/** `embed.tawk.to/<propertyId>/<widgetId>` with `Tawk_API` and `Tawk_LoadStart` as its embed code makes them. */
const tawk: ScriptRegistryEntry<TawkInput, TawkApi> = {
  name: "tawk",
  schema: /* @__PURE__ */ inputSchema<TawkInput>({
    propertyId: { required: true, check: (value) => matching(value, /^[\w-]+$/, "a property id") },
    widgetId: { required: true, check: (value) => matching(value, /^[\w-]+$/, "a widget id") },
  }),
  script: ({ propertyId, widgetId }) => ({
    src: `https://embed.tawk.to/${encodeURIComponent(propertyId)}/${encodeURIComponent(widgetId)}`,
    crossorigin: false,
  }),
  setup(_input, window) {
    const page = globals(window)
    page.Tawk_API ??= {}
    page.Tawk_LoadStart = new Date()
  },
  use() {
    const Tawk_API = globals(window).Tawk_API
    return Tawk_API && typeof Tawk_API.maximize === "function" ? { Tawk_API } : undefined
  },
  trigger: "manual",
  hosts: ["embed.tawk.to", "va.tawk.to"],
}

export default tawk
