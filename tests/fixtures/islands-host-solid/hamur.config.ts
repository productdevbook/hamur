import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "solid", experimental: { islandLibraries: ["react", "preact"] } }))
