import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: {
    cssModules: { localsConvention: "camelCase", generateScopedName: "[name]-[local]-[hash]" },
  },
}))
