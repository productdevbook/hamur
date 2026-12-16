import { defineConfig } from "hamur"
import base from "./base/hamur.config.ts"
import acme from "@acme/hamur-layer"

export default defineConfig(() => ({
  framework: "react",
  use: [base(), acme()],
}))
