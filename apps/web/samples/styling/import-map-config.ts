import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { importMap: { "remote/widget": "https://widgets.example.com/widget.js" } },
}))
