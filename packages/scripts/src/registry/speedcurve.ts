import { globals, inputSchema, numericId } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface SpeedcurveInput {
  /** The account's LUX id. */
  id: string | number
}

export interface SpeedcurveApi {
  LUX: {
    send(): void
    init(): void
    addData(name: string, value: string | number | boolean): void
    mark(name: string): void
    measure(name: string, start?: string, end?: string): void
    label?: string
  }
}

/** SpeedCurve's `lux.js?id=`; `window.LUX` is made before it loads, as its snippet does. */
const speedcurve: ScriptRegistryEntry<SpeedcurveInput, SpeedcurveApi> = {
  name: "speedcurve",
  schema: /* @__PURE__ */ inputSchema<SpeedcurveInput>({
    id: { required: true, check: numericId },
  }),
  script: ({ id }) => ({
    src: `https://cdn.speedcurve.com/js/lux.js?id=${encodeURIComponent(String(id))}`,
    defer: true,
    crossorigin: false,
  }),
  setup(_input, window) {
    globals(window).LUX ??= {}
  },
  use() {
    const LUX = globals(window).LUX
    return LUX && typeof LUX.send === "function" ? { LUX } : undefined
  },
  trigger: "client",
  hosts: ["cdn.speedcurve.com", "lux.speedcurve.com"],
}

export default speedcurve
