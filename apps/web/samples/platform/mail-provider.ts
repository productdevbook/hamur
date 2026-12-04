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
    mail: { from, transport: { type: "postmark", serverToken: env("POSTMARK_TOKEN"), messageStream: "outbound" } },
  },
})
