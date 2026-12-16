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
          ? {
              type: "smtp",
              host: "smtp.postmarkapp.com",
              port: 587,
              user: env("SMTP_USER"),
              password: env("SMTP_PASSWORD"),
            }
          : undefined,
    }),
  ],
  site: { url: dev ? "http://localhost:3000" : "https://acme.example" },
}))
