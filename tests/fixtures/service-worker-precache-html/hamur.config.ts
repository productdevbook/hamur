import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", preset: "static", serviceWorker: { generate: "precache" } }))
