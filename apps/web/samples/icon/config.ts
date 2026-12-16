import { defineConfig } from "hamur"
import icon from "@hamur/icon"

export default defineConfig(() => ({
  framework: "react",
  use: [
    icon({
      provider: "server",
      serverBundle: "local",
      clientBundle: { icons: ["mdi:home", "mdi:menu"], scan: true, sizeLimitKb: 256 },
      customCollections: [{ prefix: "brand", dir: "app/assets/icons", recursive: true }],
      cssLayer: "icons",
      cssClasses: true,
    }),
  ],
}))
