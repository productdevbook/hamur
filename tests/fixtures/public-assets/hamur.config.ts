import assets from "./modules/assets.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  use: [assets()],
}))
