import unocss from "@unocss/postcss"
import presetMini from "@unocss/preset-mini"
import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig(() => ({
  framework: "react",
  use: [
    css({
      postcss: {
        plugins: [
          unocss({
            cwd: import.meta.dir,
            configOrPath: { presets: [presetMini()], content: { filesystem: ["app/**/*.tsx"] } },
          }),
        ],
      },
    }),
  ],
}))
