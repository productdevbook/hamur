import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  routeRules: { "/news": { prerender: true, isr: 2 } },
}))
