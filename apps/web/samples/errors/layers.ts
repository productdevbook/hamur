import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  extends: ["./layers/base", "@acme/base"],
})
