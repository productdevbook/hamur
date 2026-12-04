import mail from "@hamur/mail"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig({
  framework: "react",
  modules: [mail],
  site: { url: "https://acme.example" },
  mail: { from },
  $development: { site: { url: "http://localhost:3000" } },
  $production: {
    mail: {
      from,
      transport: {
        type: "smtp",
        host: "smtp.postmarkapp.com",
        port: 587,
        user: env("SMTP_USER"),
        password: env("SMTP_PASSWORD"),
      },
    },
  },
})
