import { defineConfig } from "hamur"
import base from "@acme/base"

export default defineConfig(() => ({
  framework: "html",
  use: [base()],
}))
