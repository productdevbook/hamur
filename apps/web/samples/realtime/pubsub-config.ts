import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  server: { pubsub: { driver: "redis", url: "redis://cache:6379", channelPrefix: "hamur:" } },
}))
