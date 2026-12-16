import mail from "@hamur/mail"
import { defineConfig } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig(({ dev, mode }) => ({
  framework: "react",
  preset: "cloudflare",
  use: [
    mail({
      from,
      transport: mode === "production" ? { type: "cloudflare", binding: "EMAIL" } : undefined,
    }),
  ],
  site: { url: dev ? "http://localhost:3000" : "https://acme.example" },
}))
