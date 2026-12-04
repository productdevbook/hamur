import { definePlugin, taint, useRuntimeConfig } from "hamur/server"

export default definePlugin(() => {
  const key = String(useRuntimeConfig().stripeKey ?? "")
  if (key.length >= 8) taint(key, "Stripe secret key")
})
