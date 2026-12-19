import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  routeRules: { "/hr/**": { ipRestriction: { allow: ["10.0.0.0/8"] } } },
  use: [content(), db(), auth(), blob(), cms()],
}))
