import { defineModule, updateRuntimeConfig } from "hamur/kit"
import type { StandardSchemaV1 } from "hamur/server"

interface ShopOptions {
  currency: string
  tax: number
}

const schema: StandardSchemaV1<unknown, ShopOptions> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate(value) {
      const options = value as Partial<ShopOptions>
      if (typeof options.currency !== "string" || options.currency.length !== 3) {
        return { issues: [{ message: "Expected a three-letter currency code", path: ["currency"] }] }
      }
      return { value: { currency: options.currency, tax: options.tax ?? 0 } }
    },
  },
}

export default defineModule<ShopOptions>({
  meta: {
    name: "shop",
    configKey: "shop",
    version: "1.2.0",
    compatibility: { hamur: ">=1.0.0", frameworks: ["react", "vue"], presets: ["bun", "node"] },
  },
  defaults: (hamur) => ({ currency: hamur.options.dev ? "USD" : "EUR" }),
  schema,
  hooks: { "modules:done": () => console.log("shop: every module is set up") },
  onInstall(hamur) {
    console.log(`shop: first start of ${hamur.options.rootDir}`)
  },
  onUpgrade(_hamur, _options, previousVersion) {
    console.log(`shop: upgraded from ${previousVersion}`)
  },
  setup(options) {
    updateRuntimeConfig({ public: { shop: { currency: options.currency } } })
  },
})
