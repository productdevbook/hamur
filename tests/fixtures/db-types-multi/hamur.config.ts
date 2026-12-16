import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "vercel",
  buildDir: "generated",
  use: [
    db({
      connections: {
        analytics: { connector: "bun-sql", url: "postgres://localhost/analytics", dialect: "postgres" },
        shop: { connector: "bun-sql", url: "mysql://localhost/shop", dialect: "mysql" },
      },
    }),
  ],
}))
