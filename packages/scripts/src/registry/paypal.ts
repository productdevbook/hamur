import { globals, inputSchema, matching, texts, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface PaypalInput {
  /** The app's client id. */
  clientId: string
  /** The ISO 4217 code of the amounts; PayPal's default is `USD`. */
  currency?: string
  /** The SDK's components; PayPal's default is `["buttons"]`. */
  components?: string[]
}

export interface PaypalApi {
  paypal: {
    Buttons(options: Record<string, unknown>): {
      render(container: string | Element): Promise<void>
      isEligible(): boolean
    }
  } & Record<string, unknown>
}

/** The JavaScript SDK `sdk/js?client-id=`, with `currency` and `components` when set. */
const paypal: ScriptRegistryEntry<PaypalInput, PaypalApi> = {
  name: "paypal",
  schema: /* @__PURE__ */ inputSchema<PaypalInput>({
    clientId: { required: true, check: (value) => matching(value, /^[\w-]{10,}$/, "a PayPal client id") },
    currency: { check: (value) => matching(value, /^[A-Z]{3}$/, "a currency code (USD)") },
    components: {
      check: (value) =>
        texts(value) ??
        ((value as string[]).every((name) => /^[a-z-]+$/.test(name))
          ? undefined
          : `${JSON.stringify(value)} holds a name that is not a component (buttons, marks, messages)`),
    },
  }),
  script: ({ clientId, currency, components }) => ({
    src: withQuery("https://www.paypal.com/sdk/js", {
      "client-id": clientId,
      currency,
      components: components?.join(","),
    }),
    crossorigin: false,
  }),
  use() {
    const paypal = globals(window).paypal
    return paypal ? { paypal } : undefined
  },
  trigger: "manual",
  hosts: ["www.paypal.com", "www.paypalobjects.com"],
}

export default paypal
