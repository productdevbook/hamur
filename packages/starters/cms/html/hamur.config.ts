import { defineConfig } from "hamur"
import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { dbStorage } from "@hamur/db/storage"

export default defineConfig(() => ({
  framework: "html",
  // every instance reads the same counters, so a publish drops the page each of them cached
  storage: { "cache:tags": dbStorage({}) },
  routeRules: { "/": { swr: 60 }, "/posts/**": { swr: 60 } },
  use: [
    content(),
    db(),
    auth({ redirect: { login: "/login", home: "/admin" } }),
    blob(),
    cms({ users: "server/cms-users.ts" }),
  ],
}))
