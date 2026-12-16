import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig(() => ({
  framework: "html",
  use: [content()],
  typescript: { tsConfig: { preserveSymlinks: true } },
}))
