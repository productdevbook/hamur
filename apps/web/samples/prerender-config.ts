import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  prerender: { routes: ["/blog/hello", "/blog/world"], crawl: true, failOnError: true },
}))
