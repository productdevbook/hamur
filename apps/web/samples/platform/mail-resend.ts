import mail from "@hamur/mail"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig(({ dev, mode }) => ({
  framework: "react",
  use: [
    mail({
      from,
      transport: mode === "production" ? { type: "resend", apiKey: env("RESEND_API_KEY") } : undefined,
    }),
  ],
  site: { url: dev ? "http://localhost:3000" : "https://acme.example" },
}))
