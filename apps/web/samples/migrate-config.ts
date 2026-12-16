import { defineConfig, env } from "hamur"
import { fs } from "hamur/storage"

export default defineConfig(() => ({
  framework: "vue",
  ssr: true,
  app: { baseURL: "/", head: { titleTemplate: "%s · Shop" } },
  runtimeConfig: { apiSecret: env("API_SECRET"), public: { apiBase: "/api" } },
  routeRules: { "/blog/**": { prerender: true }, "/admin/**": { ssr: false } },
  storage: { cache: fs({ base: ".data/cache" }) },
  preset: "node",
}))
