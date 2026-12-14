export default {
  framework: "html",
  preset: "cloudflare",
  cloudflare: { websocket: "durable" },
  routeRules: {
    "/mirror/**": { rewrite: "/**" },
  },
}
