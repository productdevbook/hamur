import { createError, defineHandler, verifyTurnstile } from "hamur/server"

export const signup = defineHandler({
  route: "/api/signup",
  method: "POST",
  async handler({ email, token }: { email: string; token: string }, { event }) {
    const verdict = await verifyTurnstile(event, token, { action: "signup", hostname: "app.example" })
    if (!verdict.success) throw createError({ status: 400, message: "Captcha failed" })
    return { welcome: email }
  },
})
