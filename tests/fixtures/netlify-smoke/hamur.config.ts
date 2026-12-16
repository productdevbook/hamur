import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "netlify",
  routeRules: {
    "/about": { prerender: true },
    "/about/**": { headers: { "x-hamur-smoke": "static" } },
    "/api/**": { headers: { "x-hamur-smoke": "api" } },
    "/news": { isr: 60, cache: { tags: ["news"] } },
    "/old": { redirect: { to: "/about", status: 308 } },
    "/mirror/**": { rewrite: "/**" },
    "/extp/**": { proxy: "https://example.com/docs/**" },
  },
}))
