import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "bun",
  experimental: { runtimeBaseURL: true },
}))
