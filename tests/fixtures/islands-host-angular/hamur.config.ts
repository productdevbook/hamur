import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "angular", experimental: { islandLibraries: ["react", "vue"] } }))
