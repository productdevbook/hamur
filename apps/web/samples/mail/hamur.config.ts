import mail from "@hamur/mail"
import notifications from "@hamur/notifications"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig(({ mode, dev }) => ({
  framework: "react",
  buildDir: "generated",
  use: [
    mail({
      from,
      ...(mode === "production" ? { from, transport: { type: "resend", apiKey: env("RESEND_API_KEY") } } : {}),
    }),
    notifications({ webhook: { url: "https://hooks.acme.dev/hamur", secret: env("WEBHOOK_SECRET") } }),
  ],
  site: { url: "https://acme.example" },
  ...(dev ? { site: { url: "http://localhost:3000" } } : {}),
}))
