import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  ssr: false,
  app: { history: "hash" },
  runtimeConfig: { public: { apiBase: "https://api.example.com" } },
}))
