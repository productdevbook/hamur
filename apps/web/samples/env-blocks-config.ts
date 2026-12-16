import { defineConfig } from "hamur"
import { memory } from "hamur/storage"

export default defineConfig(({ mode, dev, test }) => ({
  framework: "react",
  build: { minify: true, sourcemap: mode === "production" ? "linked" : undefined },
  runtimeConfig: {
    public: {
      apiBase: dev ? "http://localhost:4000/api" : mode === "staging" ? "https://staging.example.com/api" : "/api",
    },
  },
  storage: test ? { default: memory() } : undefined,
}))
