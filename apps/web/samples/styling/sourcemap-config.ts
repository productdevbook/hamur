import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { sourcemap: "external", sourcemapIgnoreList: true, compileHints: false },
}))
