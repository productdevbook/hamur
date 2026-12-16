import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { importProtection: { client: { deny: ["pg", /^@internal\//] } } },
}))
