import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", experimental: { islandLibraries: ["react", "svelte"] } }))
