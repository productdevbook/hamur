import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  server: { openapi: { info: { title: "Fixture API", version: "1.0.0" } } },
}))
