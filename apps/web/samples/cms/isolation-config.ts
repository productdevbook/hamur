import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  site: { url: "https://example.com" },
  use: [
    content(),
    db({ connections: { default: { connector: "bun-sqlite", path: "/srv/cms/shared.sqlite" } } }),
    auth(),
    blob(),
    cms({
      tenancy: { baseDomain: "sites.example.com", isolation: "database", dataDir: "/srv/cms/sites" },
    }),
  ],
}))
