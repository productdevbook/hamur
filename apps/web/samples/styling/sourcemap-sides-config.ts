import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  build: { sourcemap: { client: "linked" } },
  $production: { build: { sourcemap: { server: "linked", serverSources: true } } },
})
