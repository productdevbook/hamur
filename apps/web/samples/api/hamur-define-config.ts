import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { baseURL: "/", head: { titleTemplate: "%s · Shop" } },
  runtimeConfig: { apiSecret: env("API_SECRET"), public: { apiBase: "/api" } },
  routeRules: { "/blog/**": { prerender: true } },
}))
