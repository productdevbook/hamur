import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "svelte",
  experimental: { islandLibraries: ["vue", "solid", "html"] },
}))
