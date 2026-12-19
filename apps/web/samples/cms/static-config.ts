import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  // the site; `hamur build --preset bun` builds the admin
  preset: "static",
  site: { url: "https://example.com" },
  use: [
    content(),
    db({ connections: { default: { connector: "bun-sql", url: env("DATABASE_URL") } } }),
    auth(),
    blob(),
    cms({ admin: { deployment: "separate" }, rebuildHook: env("REBUILD_HOOK") }),
  ],
}))
