import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "GET /feed": { headers: { "cache-control": "public, max-age=60" } },
    "/feed": { headers: { "x-feed": "1" } },
    "/blog/:slug": { redirect: "/posts/:slug" },
    "/old/:slug": { redirect: { to: "/new/:slug", status: 308 } },
    "/orders/:id(\\d+)": { rewrite: "/order/:id" },
    "/guide/:lang?": { headers: { "x-guide": "1" } },
    "/files/**:path": { rewrite: "/assets/**" },
  },
}))
