import { defineConfig } from "hamur"
import devtools from "@hamur/devtools"

export default defineConfig(() => ({ framework: "preact", use: [devtools()] }))
