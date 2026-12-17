import { defineConfig } from "hamur"

const LOCAL = [{ type: "host" as const, value: "127\\.0\\.0\\.1|localhost" }]

export default defineConfig(() => ({
  framework: "react",
  islands: true,
  routeRules: {
    "/old/**": { rewrite: "/new/**" },
    "/craft/**": [{ when: { missing: LOCAL }, redirect: "https://craft.example.com/**" }],
    "/craft/post/gone": [{ when: { has: LOCAL }, redirect: "/about" }],
  },
}))
