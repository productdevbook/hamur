import hover from "./modules/hover/module.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "react", islands: true, use: [hover()] }))
