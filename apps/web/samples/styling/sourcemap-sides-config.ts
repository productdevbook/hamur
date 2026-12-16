import { defineConfig } from "hamur"

export default defineConfig(({ mode }) => ({
  framework: "react",
  build: {
    sourcemap:
      mode === "production" ? { client: "linked", server: "linked", serverSources: true } : { client: "linked" },
  },
}))
