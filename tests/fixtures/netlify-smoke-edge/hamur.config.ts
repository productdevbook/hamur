import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  netlify: { edge: true },
  routeRules: {
    "/about": { prerender: true },
  },
}))
