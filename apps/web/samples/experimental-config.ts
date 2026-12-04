import { defineConfig } from "hamur"

export default defineConfig({
  framework: "html",
  experimental: {
    webmcp: true,
    mcp: true,
    offlineRetry: true,
    islands: { libraries: ["react"] },
    runtimeBaseURL: true,
  },
})
