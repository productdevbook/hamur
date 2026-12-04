import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  $development: { tasks: { runOnStart: ["db:seed"] } },
})
