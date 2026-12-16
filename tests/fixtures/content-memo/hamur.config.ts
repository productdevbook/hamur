import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  build: { sourcemap: "external", compressPublic: true, minChunkSize: 0 },
}))
