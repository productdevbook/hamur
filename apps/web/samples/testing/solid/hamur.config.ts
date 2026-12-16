import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "solid",
  typescript: { tsConfig: { jsxImportSource: "@solidjs/web" } },
}))
