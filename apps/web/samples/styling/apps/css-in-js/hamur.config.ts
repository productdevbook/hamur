import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: { "/**": { stream: false } },
}))
