import { defineConfig } from "hamur"
import image from "@hamur/image"

export default defineConfig(() => ({
  framework: "html",
  app: { scripts: false },
  use: [image()],
}))
