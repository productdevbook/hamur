import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  typescript: {
    strict: true,
    tsConfig: { noUncheckedIndexedAccess: true },
    typedPaths: true,
  },
  build: { typecheck: true },
}))
