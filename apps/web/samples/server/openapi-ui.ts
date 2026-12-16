import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    openapi: {
      info: { title: "Shop API", version: "1.4.0" },
      ui: "scalar",
      prerender: true,
    },
  },
}))
