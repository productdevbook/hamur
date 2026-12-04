import { defineConfig } from "hamur"
import sitemap from "./modules/sitemap.ts"

export default defineConfig({
  framework: "html",
  modules: [sitemap],
  sitemap: { host: "example.com" },
  typescript: { tsConfig: { noFallthroughCasesInSwitch: true } },
  hooks: {
    "prepare:types"(contexts) {
      contexts.server.include.push("../tools")
    },
  },
})
