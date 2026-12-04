import { defineConfig } from "hamur"
import { fromVite } from "@hamur/vite-compat"
import unocss from "@unocss/vite"

export default defineConfig({ framework: "react", modules: [fromVite(unocss())] })
