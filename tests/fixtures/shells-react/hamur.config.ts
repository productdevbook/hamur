import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "bun",
  islands: true,
  routeRules: { "/offer": { prerender: "shell" } },
}))
