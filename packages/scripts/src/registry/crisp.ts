import { globals, inputSchema, text } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface CrispInput {
  /** The website id (`CRISP_WEBSITE_ID`). */
  id: string
}

export interface CrispApi {
  $crisp: { push(command: unknown[]): void }
}

/** Crisp's `l.js` with `$crisp` and `CRISP_WEBSITE_ID`, as its chatbox code writes them. */
const crisp: ScriptRegistryEntry<CrispInput, CrispApi> = {
  name: "crisp",
  schema: /* @__PURE__ */ inputSchema<CrispInput>({
    id: { required: true, check: text },
  }),
  script: () => ({ src: "https://client.crisp.chat/l.js", crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    page.$crisp ??= []
    page.CRISP_WEBSITE_ID = id
  },
  use() {
    const $crisp = globals(window).$crisp
    return $crisp ? { $crisp } : undefined
  },
  trigger: "manual",
  hosts: ["client.crisp.chat"],
}

export default crisp
