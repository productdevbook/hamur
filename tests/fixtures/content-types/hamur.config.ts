import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig({
  framework: "html",
  modules: [content],
  typescript: { tsConfig: { preserveSymlinks: true } },
})
