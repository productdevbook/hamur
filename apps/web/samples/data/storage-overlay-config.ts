import { defineConfig } from "hamur"
import { fs, overlay } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: {
    content: overlay({
      layers: [fs({ base: ".data/content" }), fs({ base: "content", readOnly: true })],
    }),
  },
}))
