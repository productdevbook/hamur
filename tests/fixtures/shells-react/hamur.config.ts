export default {
  framework: "react",
  preset: "bun",
  islands: true,
  routeRules: { "/offer": { prerender: "shell" } },
}
