import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "svelte", app: { notFoundMode: "fuzzy" } }))
