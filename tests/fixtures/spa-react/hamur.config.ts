import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  ssr: false,
  app: { head: { title: "SPA app" } },
  runtimeConfig: { secret: "SPA_SECRET", public: { api: "/api" } },
}))
