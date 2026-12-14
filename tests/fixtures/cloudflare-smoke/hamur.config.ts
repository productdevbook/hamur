export default {
  framework: "html",
  preset: "cloudflare",
  cloudflare: { websocket: "durable" },
  prerender: { routes: ["/static"] },
  routeRules: {
    "/mirror/**": { rewrite: "/**" },
  },
}
