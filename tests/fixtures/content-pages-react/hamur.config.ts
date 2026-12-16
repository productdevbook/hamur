import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig(() => ({ framework: "react", use: [content()] }))
