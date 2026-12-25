import { defineConfig } from "hamur"
import { shikiBlock } from "./shiki.ts"

export default defineConfig(() => ({
  hooks: { "markdown:highlight": shikiBlock },
  framework: "html",
  islands: true,
  app: { head: { titleTemplate: "%s · Conformance" } },
  runtimeConfig: { public: { site: "Conformance", theme: "dark" } },
  routeRules: {
    "/api/no-content": { cache: { maxAge: 60 } },
    "/legal": { scripts: false },
    "/page-script-static": { scripts: false },
    "/stream-off": { stream: false },
    "/server-island": { prerender: false },
    "/spa-rule": { ssr: false },
  },
}))
