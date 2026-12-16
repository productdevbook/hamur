import rewrite from "./modules/rewrite.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  use: [rewrite()],
}))
