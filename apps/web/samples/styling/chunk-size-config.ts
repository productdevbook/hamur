import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { chunkSizeWarningLimit: 300, minChunkSize: 0 },
}))
