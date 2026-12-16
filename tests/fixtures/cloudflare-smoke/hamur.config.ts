import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "cloudflare",
  cloudflare: { websocket: "durable" },
  prerender: { routes: ["/static"] },
  routeRules: {
    "/mirror/**": { rewrite: "/**" },
  },
}))
