import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/docs/**": [{ when: { has: [{ type: "header", key: "x-beta" }] }, rewrite: "/guide/**" }],
    "/old/:slug": { redirect: { to: "/new/:slug", status: 308 } },
    "/promo": [{ when: { missing: [{ type: "cookie", key: "seen" }] }, redirect: { to: "/welcome", status: 307 } }],
  },
}))
