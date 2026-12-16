import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  ssr: false,
  preset: "static",
  build: { clientBundle: "inline" },
}))
