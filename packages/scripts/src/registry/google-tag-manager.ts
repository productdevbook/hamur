import { googleConsentMode } from "../runtime/consent-mode.ts"
import { globals, inputSchema, layerName, text, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface GoogleTagManagerInput {
  /** The container id, `GTM-XXXXXXX`. */
  id: string
  /** The dataLayer's name; default `"dataLayer"`. */
  l?: string
  /** An environment's `gtm_auth`. */
  auth?: string
  /** An environment's `gtm_preview` (`env-2`). */
  preview?: string
}

export interface GoogleTagManagerApi {
  dataLayer: unknown[]
}

/** Google Tag Manager's `gtm.js`, as the container snippet writes it; an environment adds `gtm_auth`, `gtm_preview` and `gtm_cookies_win`. */
const googleTagManager: ScriptRegistryEntry<GoogleTagManagerInput, GoogleTagManagerApi> = {
  name: "googleTagManager",
  schema: /* @__PURE__ */ inputSchema<GoogleTagManagerInput>({
    id: {
      required: true,
      check: (value) =>
        text(value) ??
        (/^GTM-[A-Z0-9]+$/.test(value as string)
          ? undefined
          : `${JSON.stringify(value)} is not a container id (GTM-XXXXXXX)`),
    },
    l: { check: (value) => text(value) ?? layerName(value) },
    auth: { check: text },
    preview: { check: text },
  }),
  script: ({ id, l, auth, preview }) => ({
    src: withQuery("https://www.googletagmanager.com/gtm.js", {
      id,
      l: l === "dataLayer" ? undefined : l,
      gtm_auth: auth,
      gtm_preview: preview,
      gtm_cookies_win: auth || preview ? "x" : undefined,
    }),
    crossorigin: false,
  }),
  setup({ l = "dataLayer" }, window) {
    const layer: unknown[] = (globals(window)[l] ??= [])
    layer.push({ "gtm.start": Date.now(), event: "gtm.js" })
  },
  use({ l = "dataLayer" }) {
    const layer = globals(window)[l]
    return Array.isArray(layer) ? { dataLayer: layer } : undefined
  },
  trigger: "client",
  hosts: ["www.googletagmanager.com"],
  bundle: true,
  consent: ({ l }) => googleConsentMode(l),
}

export default googleTagManager
