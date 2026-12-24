import { defineEnv } from "hamur"

const optional = (raw: string | undefined) => raw

export default defineEnv({
  POLAR_ACCESS_TOKEN: { schema: optional, description: "The access token of the Polar organization" },
  POLAR_WEBHOOK_SECRET: { schema: optional, description: "The secret of the webhook endpoint in Polar" },
})
