import mail from "@hamur/mail"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig(({ dev, mode }) => ({
  framework: "react",
  use: [
    mail({
      from,
      transport:
        mode === "production"
          ? { type: "smtp", host: "smtp.relay.example", user: env("SMTP_USER"), password: env("SMTP_PASSWORD") }
          : undefined,
      dkim:
        mode === "production"
          ? { domain: "acme.example", selector: "mail", privateKey: env("DKIM_PRIVATE_KEY") }
          : undefined,
    }),
  ],
  site: { url: dev ? "http://localhost:3000" : "https://acme.example" },
}))
