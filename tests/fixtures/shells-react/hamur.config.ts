export default {
  framework: "react",
  preset: "bun",
  experimental: { islands: true },
  routeRules: { "/offer": { prerender: "shell" } },
}
