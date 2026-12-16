import icons from "./modules/icons.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [icons()],
}))
