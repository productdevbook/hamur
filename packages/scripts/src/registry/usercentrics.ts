import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface UsercentricsInput {
  /** The configuration's settings id. */
  id: string
}

export interface UsercentricsApi {
  UC_UI: {
    isInitialized(): boolean
    showFirstLayer(): Promise<void>
    showSecondLayer(): Promise<void>
    acceptAllConsents(): Promise<void>
    denyAllConsents(): Promise<void>
    closeCMP(): void
  }
}

/** The CMP loader `ui/loader.js` with `data-settings-id`; it exposes `UC_UI` once the banner's settings are in. */
const usercentrics: ScriptRegistryEntry<UsercentricsInput, UsercentricsApi> = {
  name: "usercentrics",
  schema: /* @__PURE__ */ inputSchema<UsercentricsInput>({
    id: { required: true, check: (value) => matching(value, /^[\w-]+$/, "a settings id") },
  }),
  script: ({ id }) => ({
    src: "https://web.cmp.usercentrics.eu/ui/loader.js",
    crossorigin: false,
    "data-settings-id": id,
  }),
  use() {
    const UC_UI = globals(window).UC_UI
    return UC_UI ? { UC_UI } : undefined
  },
  trigger: "client",
  hosts: ["web.cmp.usercentrics.eu", "app.usercentrics.eu", "api.usercentrics.eu"],
}

export default usercentrics
