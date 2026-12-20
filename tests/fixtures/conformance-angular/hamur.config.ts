import { defineConfig } from "hamur"
import { shikiBlock } from "./shiki.ts"

export default defineConfig(() => ({
  hooks: { "markdown:highlight": shikiBlock },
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
