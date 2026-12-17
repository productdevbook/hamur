import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  app: { baseURL: "/shop/" },
  use: [fonts({ priority: ["asked"], providers: { asked: "./providers/asked.ts" } })],
  build: { assetsInlineLimit: 0 },
}))
