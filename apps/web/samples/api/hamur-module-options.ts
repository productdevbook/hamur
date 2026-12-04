import { defineConfig } from "hamur"
import sitemap from "./modules/sitemap.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    sitemap?: { hostname?: string }
  }
}

export default defineConfig({ modules: [sitemap], sitemap: { hostname: "https://example.com" } })
