import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  devServer: {
    port: 3000,
    https: { key: "./certs/key.pem", cert: "./certs/cert.pem" },
  },
}))
