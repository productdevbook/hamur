import auth from "@hamur/auth"
import db from "@hamur/db"
import mail from "@hamur/mail"
import notifications from "@hamur/notifications"
import { defineConfig, env } from "hamur"

const from = "Acme <hello@acme.example>"

export default defineConfig({
  framework: "react",
  buildDir: "generated",
  preset: "bun",
  modules: [auth, db, mail, notifications],
  site: { url: "https://acme.example" },
  mail: { from },
  $development: { site: { url: "http://localhost:3000" } },
  $production: { mail: { from, transport: { type: "resend", apiKey: env("RESEND_API_KEY") } } },
})
