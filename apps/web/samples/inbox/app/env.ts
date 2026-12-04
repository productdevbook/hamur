import { defineEnv } from "hamur"

const optional = (raw: string | undefined) => raw

export default defineEnv({
  RESEND_API_KEY: { schema: optional, description: "The Resend API key; only a build that sends mail needs it" },
})
