import { defineConfig } from "hamur"
import db from "@hamur/db"

export default defineConfig(({ mode }) => ({
  framework: "react",
  use: [
    db({
      migrate: mode === "remote" ? false : undefined,
      connections: {
        default: {
          connector: "d1",
          binding: "DB",
          dev:
            mode === "remote"
              ? { connector: "client", dialect: "sqlite", client: "./server/db/d1-http-client.ts" }
              : { connector: "bun-sqlite", path: ".data/dev.sqlite" },
        },
      },
    }),
  ],
}))
