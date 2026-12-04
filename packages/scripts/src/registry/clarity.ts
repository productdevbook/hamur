import { globals, inputSchema, text } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface ClarityInput {
  /** The project id. */
  id: string
}

export interface ClarityApi {
  clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
}

/** Microsoft Clarity's tag and its `clarity` queue, as its install snippet writes them. */
const clarity: ScriptRegistryEntry<ClarityInput, ClarityApi> = {
  name: "clarity",
  schema: /* @__PURE__ */ inputSchema<ClarityInput>({
    id: {
      required: true,
      check: (value) =>
        text(value) ??
        (/^[a-z0-9]+$/i.test(value as string) ? undefined : `${JSON.stringify(value)} is not a Clarity project id`),
    },
  }),
  script: ({ id }) => ({ src: `https://www.clarity.ms/tag/${id}`, crossorigin: false }),
  setup(_input, window) {
    const page = globals(window)
    page.clarity ??= function clarity() {
      ;(page.clarity.q ??= []).push(arguments)
    }
  },
  use() {
    const clarity = globals(window).clarity
    return typeof clarity === "function" ? { clarity } : undefined
  },
  trigger: "client",
  hosts: ["www.clarity.ms", "c.clarity.ms"],
}

export default clarity
