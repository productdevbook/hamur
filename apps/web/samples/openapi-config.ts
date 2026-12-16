import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    openapi: {
      info: { title: "Shop API", version: "1.4.0" },
      servers: [{ url: "https://shop.example.com" }],
      components: { securitySchemes: { session: { type: "apiKey", in: "cookie", name: "__Host-hamur-session" } } },
      security: [{ session: [] }],
    },
  },
}))
