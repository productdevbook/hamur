import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    content(),
    db({ connections: { default: { connector: "bun-sqlite", path: ".data/site.sqlite" } } }),
    auth(),
    blob(),
    cms({
      tenancy: { baseDomain: "sites.example.com" },
      plans: {
        free: { entries: 500, users: 5, mediaBytes: 1_000_000_000, requests: 10_000 },
        pro: { entries: 50_000, mediaBytes: 50_000_000_000 },
      },
    }),
  ],
}))
