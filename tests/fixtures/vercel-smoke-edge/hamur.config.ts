import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "vercel",
  vercel: { runtime: "edge" },
}))
