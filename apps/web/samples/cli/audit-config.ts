import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  audit: {
    firstLoad: 150 * 1024,
    rules: ["seo", "perf", "!img-lazy-first"],
  },
}))
