import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "vue", experimental: { islandLibraries: ["react", "svelte"] } }))
