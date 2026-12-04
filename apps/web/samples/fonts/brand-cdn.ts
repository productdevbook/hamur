import type { FontProvider } from "@hamur/fonts"

export default {
  name: "brand-cdn",
  async resolveFont(family, options) {
    if (family !== "Brand Sans") return undefined
    return {
      fonts: options.weights.map((weight) => ({
        src: [{ url: `https://fonts.example.com/brand-sans-${weight}.woff2`, format: "woff2" }],
        weight,
        style: "normal",
      })),
    }
  },
} satisfies FontProvider
