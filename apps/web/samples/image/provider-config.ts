import { defineConfig } from "hamur"
import image from "@hamur/image"
import blob from "@hamur/blob"

export default defineConfig({
  framework: "react",
  modules: [image, blob],
  image: {
    provider: "cloudinary",
    providers: { cloudinary: { options: { cloudName: "demo" } } },
    sources: { blob: { prefix: "/blob/" } },
  },
})
