import { defineConfig } from "hamur"
import { fromVite } from "@hamur/vite-compat"
import svgr from "vite-plugin-svgr"

export default defineConfig(() => ({
  framework: "react",
  use: [fromVite(svgr({ svgrOptions: { svgProps: { "data-svgr": "yes" } } }))],
}))
