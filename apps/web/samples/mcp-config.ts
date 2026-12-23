import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  app: { origin: "https://blog.example.com" },
  runtimeConfig: { mcpToken: env("MCP_TOKEN") },
  experimental: { mcp: true },
}))
