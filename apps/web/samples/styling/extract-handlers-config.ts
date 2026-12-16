import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "static",
  build: { extractAsyncDataHandlers: true },
}))
