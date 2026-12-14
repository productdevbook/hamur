const LOCAL = [{ type: "host" as const, value: "127\\.0\\.0\\.1|localhost" }]

export default {
  framework: "react",
  routeRules: {
    "/old/**": { rewrite: "/new/**" },
    "/craft/**": [{ when: { missing: LOCAL }, redirect: "https://craft.example.com/**" }],
    "/craft/post/gone": [{ when: { has: LOCAL }, redirect: "/about" }],
  },
}
