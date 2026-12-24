import { defineConfig, env } from "hamur"
import auth from "@hamur/auth"
import db from "@hamur/db"
import polar from "@hamur/polar"

export default defineConfig(({ mode }) => ({
  framework: "react",
  use: [
    db({ migrate: "start" }),
    auth(),
    polar({
      products: {
        "pro-monthly": { interval: "month", benefits: ["pro"] },
        handbook: { benefits: ["handbook"] },
      },
      accessToken: env("POLAR_ACCESS_TOKEN"),
      webhookSecret: env("POLAR_WEBHOOK_SECRET"),
      ...(mode === "sandbox" ? { server: "sandbox" } : {}),
    }),
  ],
  site: { url: "http://localhost:3000" },
}))
