import alpine from "@hamur/alpine"
import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", use: [alpine({ entrypoint: "./app/alpine.ts" })] }))
