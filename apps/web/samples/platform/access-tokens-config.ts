import auth from "@hamur/auth"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  modules: [auth, db],
  auth: { accessTokens: { user: "server/token-user.ts" } },
})
