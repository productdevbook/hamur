import image from "@hamur/image"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  app: { scripts: false },
  use: [image({ widths: [320, 640] })],
}))
