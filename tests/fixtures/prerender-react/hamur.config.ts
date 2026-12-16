import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "bun",
  prerender: { crawl: false, routes: ["/", ...Array.from({ length: 50 }, (_, index) => `/p/${index}`)] },
}))
