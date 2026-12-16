import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", ssr: false, build: { clientBundle: "inline" } }))
