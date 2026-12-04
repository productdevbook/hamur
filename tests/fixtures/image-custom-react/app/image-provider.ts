import type { ImageProvider } from "@hamur/image"

export default {
  formats: ["webp", "jpeg"],
  negotiates: false,
  fits: ["cover", "inside"],
  modifiers: [],
  getImage: (src, { modifiers: m, options }) =>
    `${String(options.base)}${src}?w=${m.width ?? ""}&h=${m.height ?? ""}&fit=${m.fit ?? ""}&fmt=${m.format ?? ""}`,
} satisfies ImageProvider
