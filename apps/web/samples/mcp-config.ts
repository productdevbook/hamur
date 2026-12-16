import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  app: { origin: "https://blog.example.com" },
  experimental: { mcp: true },
}))
