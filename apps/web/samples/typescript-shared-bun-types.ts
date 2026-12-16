import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  hooks: {
    "prepare:types"({ shared }) {
      shared.compilerOptions.types = [...(shared.compilerOptions.types ?? []), "bun"]
    },
  },
}))
