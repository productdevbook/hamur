import icon from "@hamur/icon"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [icon({ cssClasses: true })],
}))
