import db from "@hamur/db"
import mail from "@hamur/mail"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig({
  framework: "react",
  preset: "bun",
  modules: [db, mail],
  site: { url: "https://acme.example" },
  mail: { from, queue: true },
  tasks: { queue: { driver: "db", maxAttempts: 5 } },
  $development: { site: { url: "http://localhost:3000" } },
  $production: { mail: { from, queue: true, transport: { type: "resend", apiKey: env("RESEND_API_KEY") } } },
})
