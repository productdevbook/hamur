import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/": [
      { when: { has: [{ type: "cookie", key: "bucket", value: "b" }] }, rewrite: "/home-b" },
      { when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] }, rewrite: "/tenants/:tenant" },
      { headers: { "x-home": "default" } },
    ],
    "GET /docs/**": [
      {
        when: { has: [{ type: "header", key: "x-beta" }], missing: [{ type: "query", key: "stable" }] },
        rewrite: "/guide/**",
      },
    ],
  },
}))
