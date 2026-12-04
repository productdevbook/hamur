import mail from "@hamur/mail"
import { defineConfig } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig({
  framework: "react",
  preset: "cloudflare",
  modules: [mail],
  site: { url: "https://acme.example" },
  mail: { from },
  $development: { site: { url: "http://localhost:3000" } },
  $production: { mail: { from, transport: { type: "cloudflare", binding: "EMAIL" } } },
})
