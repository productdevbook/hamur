import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  dir: { pages: ["pages", "admin-pages"] },
  routeRules: {
    "/old/**": { redirect: "/new/**" },
    "/remote/**": { proxy: "http://upstream.invalid/secret-target/**" },
    "/admin/**": { appLayout: "wide" },
    "/wide/**": { appLayout: "wide" },
  },
}))
