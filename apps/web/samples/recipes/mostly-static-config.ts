import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "node",
  prerender: { routes: ["/about", "/pricing"], crawl: true, failOnError: true },
  routeRules: {
    "/": { prerender: true },
    "/blog/**": { swr: 600 },
    "/dashboard/**": { ssr: false },
  },
}))
