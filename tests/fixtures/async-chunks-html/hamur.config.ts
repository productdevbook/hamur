import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", preset: "static", build: { extractAsyncDataHandlers: true } }))
