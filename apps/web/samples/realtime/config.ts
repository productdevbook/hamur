import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "cloudflare",
  cloudflare: { websocket: "durable" },
  server: {
    pubsub: false,
    syncedState: { path: "/_hamur/synced", maxKeys: 10000, maxSubscriptions: 1000 },
  },
}))
