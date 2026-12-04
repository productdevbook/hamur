import { defineConfig, env } from "hamur"
import db from "@hamur/db"

export default defineConfig({
  framework: "react",
  preset: "bun",
  modules: [db],
  db: { connections: { default: { connector: "bun-sql", url: env("DATABASE_URL") } } },
  tasks: { queue: { driver: "db", concurrency: 4, maxAttempts: 5 } },
})
