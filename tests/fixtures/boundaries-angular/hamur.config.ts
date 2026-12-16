import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "angular", app: { notFoundMode: "fuzzy" } }))
