import { defineConfig } from "hamur"
import devtools from "@hamur/devtools"

export default defineConfig(() => ({
  framework: "html",
  use: [devtools({ shortcut: "shift+alt+d", placement: "bottom-center" })],
}))
