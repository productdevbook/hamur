import { defineConfig } from "hamur"
import db from "@hamur/db"

export default defineConfig(() => ({
  framework: "react",
  use: [
    db({ connections: { default: { connector: "client", dialect: "postgres", client: "./server/db/client.ts" } } }),
  ],
}))
