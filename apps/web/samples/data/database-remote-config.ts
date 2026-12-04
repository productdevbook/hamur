import { defineConfig } from "hamur"
import db from "@hamur/db"

export default defineConfig({
  framework: "react",
  modules: [db],
  db: {
    connections: {
      default: { connector: "d1", binding: "DB", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } },
    },
  },
  $env: {
    remote: {
      db: {
        migrate: false,
        connections: {
          default: {
            connector: "d1",
            binding: "DB",
            dev: { connector: "client", dialect: "sqlite", client: "./server/db/d1-http-client.ts" },
          },
        },
      },
    },
  },
})
