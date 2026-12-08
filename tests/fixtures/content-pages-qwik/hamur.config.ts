import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig({
  framework: "qwik",
  modules: [content],
  routeRules: { "/**": { stream: false } },
})
