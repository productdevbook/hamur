import { defineConfig } from "hamur"
import image from "@hamur/image"
import blob from "@hamur/blob"

export default defineConfig(() => ({
  framework: "react",
  use: [
    image({
      provider: "cloudinary",
      providers: { cloudinary: { options: { cloudName: "demo" } } },
      sources: { blob: { prefix: "/blob/" } },
    }),
    blob(),
  ],
}))
