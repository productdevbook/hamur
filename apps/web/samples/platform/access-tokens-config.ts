import auth from "@hamur/auth"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [auth({ accessTokens: { user: "server/token-user.ts" } }), db()],
}))
