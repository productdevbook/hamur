import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface DatabuddyInput {
  /** The website's client id. */
  clientId: string
}

export interface DatabuddyApi {
  databuddy: {
    track(event: string, properties?: Record<string, unknown>): void
    screenView(properties?: Record<string, unknown>): void
  }
}

/** Databuddy's `databuddy.js` with `data-client-id`. */
const databuddy: ScriptRegistryEntry<DatabuddyInput, DatabuddyApi> = {
  name: "databuddy",
  schema: /* @__PURE__ */ inputSchema<DatabuddyInput>({
    clientId: { required: true, check: (value) => matching(value, /^[\w-]+$/, "a Databuddy client id") },
  }),
  script: ({ clientId }) => ({
    src: "https://cdn.databuddy.cc/databuddy.js",
    crossorigin: false,
    "data-client-id": clientId,
  }),
  use() {
    const databuddy = globals(window).databuddy
    return databuddy ? { databuddy } : undefined
  },
  trigger: "client",
  hosts: ["cdn.databuddy.cc", "basket.databuddy.cc"],
}

export default databuddy
