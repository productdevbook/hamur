import { defineConfig } from "hamur"
import { redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  preset: "node",
  server: {
    trustProxy: true,
    requestIP: { xForwardedFor: true, trustedHops: 1 },
    health: true,
  },
  storage: {
    cache: redis(),
  },
}))
