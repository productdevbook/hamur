import type { ImageProvider } from "../types.ts"

export default {
  formats: [],
  negotiates: false,
  fits: [],
  modifiers: [],
  getImage: (src) => src,
} satisfies ImageProvider
