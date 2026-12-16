import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    db({
      connections: {
        default: { connector: "bun-sqlite", path: ".data/queries.sqlite" },
        analytics: { connector: "bun-sql", url: "postgres://localhost/analytics", dialect: "postgres" },
      },
    }),
  ],
}))
