import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  buildDir: "generated",
  server: { graphql: true },
}))
