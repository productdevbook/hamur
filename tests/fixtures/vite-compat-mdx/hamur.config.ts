import { defineConfig } from "hamur"
import { fromVite } from "@hamur/vite-compat"
import mdx from "@mdx-js/rollup"

export default defineConfig(() => ({ framework: "react", use: [fromVite(mdx())] }))
