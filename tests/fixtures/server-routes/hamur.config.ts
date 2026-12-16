import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  routeRules: {
    "/api/count": { swr: 60 },
    "/count2": { swr: 60 },
    "/count3": { swr: 60 },
    "GET /feed": { swr: 60 },
    "/": [{ when: { has: [{ type: "cookie", key: "beta" }] }, rewrite: "/beta" }],
  },
}))
