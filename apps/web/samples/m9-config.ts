import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  devServer: { allowedHosts: [".ngrok.app", "app.test"] },
  server: { trustProxy: true, allowedHosts: ["example.com", ".example.com"] },
  app: {
    linkProtocols: ["http", "https", "mailto", "tel", "sms", "whatsapp"],
    teleportId: "teleports",
    teleportTag: "div",
    teleportAttrs: { class: "teleports" },
  },
  prerender: { conflict: "error" },
  cloudflare: { env: "staging" },
}))
