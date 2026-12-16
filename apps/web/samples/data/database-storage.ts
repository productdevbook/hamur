import { defineConfig, env } from "hamur"
import db from "@hamur/db"
import { dbStorage } from "@hamur/db/storage"

export default defineConfig(() => ({
  framework: "react",
  use: [db({ connections: { default: { connector: "bun-sql", url: env("DATABASE_URL") } } })],
  storage: {
    sessions: dbStorage({ connection: "default", table: "hamur_storage" }),
  },
}))
