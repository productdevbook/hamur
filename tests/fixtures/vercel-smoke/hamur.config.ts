import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "vercel",
  routeRules: {
    "/about": { prerender: true, headers: { "x-hamur-smoke": "static" } },
    "/api/**": { headers: { "x-hamur-smoke": "api" } },
    "/api/long/**": { function: { maxDuration: 30 } },
    "/news": { isr: 60, cache: { tags: ["news"] } },
    "/old": { redirect: { to: "/about", status: 308 } },
    "/ext": { proxy: "https://example.com/" },
    "/moved/**": { redirect: { to: "/about/**", status: 308 } },
    "/mirror/**": { rewrite: "/**" },
    "/extp/**": { proxy: "https://example.com/docs/**" },
    "/exte/**": { proxy: `${env("SMOKE_UPSTREAM")}/**` },
  },
}))
