import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  server: {
    maxBodySize: 2 * 1024 * 1024,
  },
  build: {
    importProtection: { client: { deny: ["pg", /^@internal\//] } },
  },
}))
