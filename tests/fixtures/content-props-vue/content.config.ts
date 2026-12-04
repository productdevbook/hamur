import { defineCollection, defineContentConfig, fromComponent } from "@hamur/content"

export default defineContentConfig({
  collections: {
    heroes: defineCollection({
      type: "data",
      source: "heroes/*.yml",
      schema: fromComponent<typeof import("./app/components/Hero.props.ts")>("#app/components/Hero"),
    }),
  },
})
