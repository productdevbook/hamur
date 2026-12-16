import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  islands: true,
  experimental: { islandLibraries: ["preact", "svelte"] },
}))
