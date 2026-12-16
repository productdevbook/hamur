import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "svelte", islands: true, experimental: { islandLibraries: ["vue"] } }))
