import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "vue", islands: true, experimental: { islandLibraries: ["svelte"] } }))
