import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** Stripe.js takes its key in `Stripe(key)`, not in the tag. */
export type StripeInput = Record<string, never>

export interface StripeApi {
  Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
}

/** Stripe.js v3, the evergreen version Stripe keeps supporting (`js.stripe.com/v3/`). */
const stripe: ScriptRegistryEntry<StripeInput, StripeApi> = {
  name: "stripe",
  schema: /* @__PURE__ */ inputSchema<StripeInput>({}),
  script: () => ({ src: "https://js.stripe.com/v3/", crossorigin: false }),
  use() {
    const Stripe = globals(window).Stripe
    return typeof Stripe === "function" ? { Stripe } : undefined
  },
  trigger: "client",
  hosts: ["js.stripe.com", "api.stripe.com", "m.stripe.network"],
}

export default stripe
