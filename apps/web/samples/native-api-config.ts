import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/api/**": {
      cors: {
        origin: ["capacitor://localhost", "http://localhost", "tauri://localhost", "http://tauri.localhost"],
        credentials: true,
      },
    },
  },
}))
