import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "angular",
  islands: true,
  app: { head: { titleTemplate: "%s · Conformance" } },
  runtimeConfig: { public: { site: "Conformance", theme: "dark" } },
  routeRules: {
    "/legal": { scripts: false },
    "/page-script-static": { scripts: false },
    "/stream-off": { stream: false },
    "/server-island": { prerender: false },
    "/spa-rule": { ssr: false },
  },
}))
