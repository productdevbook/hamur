import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  dir: { pages: ["pages", "admin-pages"] },
  app: { routeDiscovery: "lazy", notFoundMode: "fuzzy", caseSensitive: false, trailingSlash: "strict" },
  build: { serverBundles: { admin: ["/admin", "/admin/**"] } },
}))
