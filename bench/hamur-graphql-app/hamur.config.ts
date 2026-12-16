import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: { graphql: { documents: "any", introspection: false } },
}))
