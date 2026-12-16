import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  typescript: {
    openapi: {
      petstore: { source: "https://petstore.test/openapi.json", baseURL: "https://petstore.test" },
    },
  },
}))
