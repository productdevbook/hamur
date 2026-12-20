import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  serviceWorker: {
    register: true,
    dev: false,
    generate: false,
    exclude: [],
  },
}))
