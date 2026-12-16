import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "vue", app: { notFoundMode: "fuzzy" } }))
