import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import image from "@hamur/image"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    content(),
    db({ connections: { default: { connector: "bun-sqlite", path: ".data/site.sqlite" } } }),
    auth(),
    blob(),
    image({ sources: { blob: { prefix: "/blob/" } } }),
    cms({ tenancy: { baseDomain: "sites.example.com" }, search: { collections: ["posts"] } }),
  ],
}))
