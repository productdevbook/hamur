import { globals, inputSchema, oneOf, text, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface GoogleRecaptchaInput {
  siteKey: string
  /** `"v3"` (default) loads with `render=<siteKey>`; `"v2"` renders the checkbox widgets of the page. */
  version?: "v2" | "v3"
  /** The widget's language. */
  hl?: string
}

export interface GoogleRecaptchaApi {
  grecaptcha: {
    ready(callback: () => void): void
    execute(siteKey: string, options: { action: string }): Promise<string>
    render(container: string | Element, parameters: Record<string, unknown>): number
    getResponse(widgetId?: number): string
    reset(widgetId?: number): void
  }
}

/** reCAPTCHA's `api.js`; the request keeps the page's origin as referrer, as the key's domain check expects. */
const googleRecaptcha: ScriptRegistryEntry<GoogleRecaptchaInput, GoogleRecaptchaApi> = {
  name: "googleRecaptcha",
  schema: /* @__PURE__ */ inputSchema<GoogleRecaptchaInput>({
    siteKey: { required: true, check: text },
    version: { check: (value) => oneOf(value, ["v2", "v3"]) },
    hl: { check: text },
  }),
  script: ({ siteKey, version = "v3", hl }) => ({
    src: withQuery("https://www.google.com/recaptcha/api.js", { render: version === "v3" ? siteKey : undefined, hl }),
    crossorigin: false,
    referrerpolicy: "strict-origin-when-cross-origin",
  }),
  use() {
    const grecaptcha = globals(window).grecaptcha
    return grecaptcha ? { grecaptcha } : undefined
  },
  trigger: "manual",
  hosts: ["www.google.com", "www.gstatic.com"],
}

export default googleRecaptcha
