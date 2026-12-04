import type { PageMeta } from "hamur/app"

export const meta = {
  head: {
    htmlAttrs: { lang: "tr" },
    titleTemplate: (title) => (title ? `${title} | Mağaza` : "Mağaza"),
  },
} satisfies PageMeta
