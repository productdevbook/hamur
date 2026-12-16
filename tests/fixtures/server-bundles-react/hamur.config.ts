import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { serverBundles: { admin: ["/admin/**"], blog: ["/blog/**"] } },
}))
