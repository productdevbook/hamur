import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  experimental: { islandLibraries: ["html"] },
}))
