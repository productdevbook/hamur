export default {
  framework: "angular",
  experimental: { islands: true },
  app: { head: { titleTemplate: "%s · Conformance" } },
  runtimeConfig: { public: { site: "Conformance", theme: "dark" } },
  routeRules: {
    "/legal": { scripts: false },
    "/stream-off": { stream: false },
    "/server-island": { prerender: false },
  },
}
