import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "preact", app: { notFoundMode: "fuzzy" } }))
