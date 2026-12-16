import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { license: { fileName: "licenses.json", includeServer: false } },
}))
