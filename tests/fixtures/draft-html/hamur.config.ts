import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  runtimeConfig: { draftSecret: "fixture-draft-secret-0123456789abcdef" },
  routeRules: { "/blog/**": { swr: 3600 } },
}))
