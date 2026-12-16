import { defineConfig } from "hamur"
import base from "@acme/base"
import acmeLayer from "acme-layer"

export default defineConfig(() => ({
  framework: "react",
  use: [base(), acmeLayer()],
}))
