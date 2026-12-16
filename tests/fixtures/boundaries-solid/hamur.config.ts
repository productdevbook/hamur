import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "solid", app: { notFoundMode: "fuzzy" } }))
