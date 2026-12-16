import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  devServer: {
    port: 4000,
    host: "0.0.0.0",
    open: "/docs",
    allowedHosts: [".ngrok.app"],
    warmup: ["/", "/pricing"],
    watch: { poll: 300 },
    tasks: true,
    handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }],
  },
}))
