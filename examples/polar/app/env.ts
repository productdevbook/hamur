import { defineEnv } from "hamur"

export default defineEnv({
  POLAR_ACCESS_TOKEN: { default: "", description: "Access token of the Polar organization" },
  POLAR_WEBHOOK_SECRET: { default: "", description: "Secret of the webhook endpoint in Polar" },
})
