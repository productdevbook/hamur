import base from "./layers/base/hamur.config.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [base()],
}))
