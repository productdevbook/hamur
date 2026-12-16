import { defineConfig, env } from "hamur"
import db from "@hamur/db"

export default defineConfig(() => ({
  framework: "react",
  use: [
    db({
      migrate: "start",
      connections: {
        default: {
          connector: "bun-sql",
          url: env("DATABASE_URL"),
          dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" },
        },
        analytics: { connector: "client", dialect: "postgres", client: "./server/db/analytics-client.ts" },
      },
    }),
  ],
}))
