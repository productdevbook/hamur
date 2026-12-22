import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "qwik", experimental: { islandLibraries: ["react", "solid"] } }))
