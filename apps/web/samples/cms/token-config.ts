import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [content(), db(), auth({ accessTokens: { user: "server/token-user.ts" } }), blob(), cms()],
}))
