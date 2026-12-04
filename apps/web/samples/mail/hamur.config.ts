import mail from "@hamur/mail"
import notifications from "@hamur/notifications"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig({
  framework: "react",
  buildDir: "generated",
  modules: [mail, notifications],
  site: { url: "https://acme.example" },
  mail: { from },
  notifications: { webhook: { url: "https://hooks.acme.dev/hamur", secret: env("WEBHOOK_SECRET") } },
  $development: { site: { url: "http://localhost:3000" } },
  $production: { mail: { from, transport: { type: "resend", apiKey: env("RESEND_API_KEY") } } },
})
