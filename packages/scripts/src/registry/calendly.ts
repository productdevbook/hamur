import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The widget takes its event URL in `Calendly.initInlineWidget({ url })`, not in the tag. */
export type CalendlyInput = Record<string, never>

export interface CalendlyApi {
  Calendly: {
    initInlineWidget(options: {
      url: string
      parentElement: Element
      prefill?: Record<string, unknown>
      utm?: Record<string, string>
    }): void
    initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
    initBadgeWidget(options: { url: string; text: string; color: string; textColor: string; branding?: boolean }): void
    showPopupWidget(url: string): void
    closePopupWidget(): void
  }
}

/** Calendly's `widget.js`; the popup and badge widgets also need `widget.css` from the same host in the page's head. */
const calendly: ScriptRegistryEntry<CalendlyInput, CalendlyApi> = {
  name: "calendly",
  schema: /* @__PURE__ */ inputSchema<CalendlyInput>({}),
  script: () => ({ src: "https://assets.calendly.com/assets/external/widget.js", crossorigin: false }),
  use() {
    const Calendly = globals(window).Calendly
    return Calendly ? { Calendly } : undefined
  },
  trigger: "manual",
  hosts: ["assets.calendly.com", "calendly.com"],
}

export default calendly
