import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { dbStorage } from "@hamur/db/storage"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  storage: { "cache:tags": dbStorage({}) },
  routeRules: { "/": { swr: 60 }, "/posts/**": { swr: 60 } },
  use: [content(), db(), auth(), blob(), cms()],
}))
