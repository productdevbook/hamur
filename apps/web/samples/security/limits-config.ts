import { defineConfig, env } from "hamur"
import { redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  server: { requestIP: { xForwardedFor: true, trustedHops: 1 } },
  storage: { ratelimit: redis({ url: env("REDIS_URL") }) },
  routeRules: {
    "/api/**": { rateLimit: { limit: 100, window: 60 } },
    "/api/login": { rateLimit: { limit: 5, window: 60, key: "fingerprint" } },
    "/internal/**": { ipRestriction: { allow: ["10.0.0.0/8"] } },
    "/upload/**": { bodyLimit: 10 * 1024 * 1024, timeout: 120 },
    "/api/report": { timeout: 15 },
  },
}))
