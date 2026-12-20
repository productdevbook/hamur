import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  serviceWorker: {
    generate: "precache",
    exclude: ["app/locales/**", "public/videos/**"],
  },
}))
