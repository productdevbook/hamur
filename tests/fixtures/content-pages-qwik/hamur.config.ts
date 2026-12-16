import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig(() => ({
  framework: "qwik",
  use: [content()],
  routeRules: { "/**": { stream: false } },
}))
