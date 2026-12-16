import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "vercel",
  vercel: { functions: { maxDuration: 30 } },
}))
