import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "preact", experimental: { islandLibraries: ["react", "solid"] } }))
