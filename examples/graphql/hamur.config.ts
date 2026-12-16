import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: { graphql: { maskErrors: true, limits: { depth: 6, cost: 500 } } },
}))
