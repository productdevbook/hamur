import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  experimental: {
    webmcp: true,
    mcp: true,
    islandLibraries: ["react"],
    runtimeBaseURL: true,
  },
}))
