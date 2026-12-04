import type { DevtoolsOptions } from "@hamur/devtools"
import { defineConfig } from "hamur"
import devtools2 from "@hamur/devtools"

const devtools = { shortcut: "shift+alt+d", placement: "bottom-center" } satisfies DevtoolsOptions

export default defineConfig({
  framework: "html",
  modules: [devtools2],
  devtools,
})
