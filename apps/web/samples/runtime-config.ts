import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  runtimeConfig: {
    apiSecret: env("API_KEY"),
    limits: { perMinute: 60 },
    public: { siteName: "My shop", analyticsId: env("GA_ID"), apiBase: "/api", theme: "light" },
  },
}))
