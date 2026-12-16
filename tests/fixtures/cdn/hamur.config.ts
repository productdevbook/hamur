import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", preset: "bun", app: { cdnURL: "https://cdn.test/" } }))
