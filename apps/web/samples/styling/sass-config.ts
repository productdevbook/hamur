import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig(() => ({
  framework: "react",
  use: [
    css({
      sass: { additionalData: '@use "#app/styles/vars" as *;', loadPaths: ["styles"] },
    }),
  ],
}))
