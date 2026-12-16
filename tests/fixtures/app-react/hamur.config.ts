import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  buildDir: "generated",
  runtimeConfig: {
    apiSecret: env("API_SECRET"),
    public: {
      apiBase: env("API_BASE"),
      feature: env("FEATURE"),
      theme: "dark",
      name: "Config name",
      nested: { a: 1, b: 2 },
    },
  },
}))
