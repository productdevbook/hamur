import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  cacheDir: "node_modules/.cache/hamur",
  build: { cache: true },
}))
