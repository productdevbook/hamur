import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  server: {
    securityHeaders: {
      hsts: { maxAge: 63072000, includeSubDomains: true, preload: true },
      permissionsPolicy: { camera: [], geolocation: ["self", "https://maps.example"] },
      crossOriginOpenerPolicy: "same-origin",
      crossOriginEmbedderPolicy: "credentialless",
    },
  },
}))
