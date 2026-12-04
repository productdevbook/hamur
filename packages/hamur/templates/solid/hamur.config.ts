import { defineConfig } from "hamur"
import devtools from "@hamur/devtools"

export default defineConfig({
  framework: "solid",
  modules: [devtools],
  typescript: { tsConfig: { jsxImportSource: "@solidjs/web" } },
})
