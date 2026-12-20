import paintH3 from "./paint-h3.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  markdown: { rehypePlugins: [paintH3] },
  framework: "preact",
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
