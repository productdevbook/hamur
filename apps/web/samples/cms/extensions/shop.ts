import { defineCmsExtension } from "@hamur/cms/client"

export default defineCmsExtension({
  name: "acme-shop",
  fields: {
    "acme-color": {
      label: "Color",
      schema: { type: "string", maxLength: 7 },
      element: () => import("./color-field.ts"),
    },
  },
  pages: [{ path: "acme-stock", title: "Stock", can: "Cms::settings", element: () => import("./stock-page.ts") }],
})
