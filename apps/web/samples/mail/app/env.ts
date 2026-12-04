import { defineEnv } from "hamur"

const optional = (raw: string | undefined) => raw

export default defineEnv({
  RESEND_API_KEY: { schema: optional, description: "The Resend API key; only a build that sends mail needs it" },
  WEBHOOK_SECRET: { schema: optional, description: "The secret that signs webhooks: whsec_ and the base64 of a key" },
})
