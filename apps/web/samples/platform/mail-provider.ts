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
          ? { type: "postmark", serverToken: env("POSTMARK_TOKEN"), messageStream: "outbound" }
          : undefined,
    }),
  ],
  site: { url: dev ? "http://localhost:3000" : "https://acme.example" },
}))
