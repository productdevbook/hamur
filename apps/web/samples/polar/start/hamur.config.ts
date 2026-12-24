import auth from "@hamur/auth"
import db from "@hamur/db"
import polar from "@hamur/polar"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [
    db({ migrate: "start" }),
    auth(),
    polar({
      products: {
        "pro-monthly": { interval: "month", benefits: ["pro"] },
        handbook: { benefits: ["handbook"] },
      },
    }),
  ],
  site: { url: "https://acme.dev" },
}))
