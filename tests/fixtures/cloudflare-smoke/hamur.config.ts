export default {
  framework: "html",
  preset: "cloudflare",
  cloudflare: { websocket: "durable" },
  routeRules: {
    "/about": { prerender: true },
    "/mirror/**": { rewrite: "/**" },
  },
}
