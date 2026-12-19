import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { dbStorage } from "@hamur/db/storage"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  site: { url: "https://example.com" },
  storage: { "cache:tags": dbStorage({}), data: dbStorage({}), session: dbStorage({}) },
  use: [
    content(),
    db(),
    auth({ redirect: { login: "/login", home: "/admin" } }),
    blob(),
    cms({
      users: "server/cms-users.ts",
      tenancy: { baseDomain: "sites.example.com", dnsResolver: "https://cloudflare-dns.com/dns-query" },
    }),
  ],
}))
