import { defineCollection, defineContentConfig } from "@hamur/content"
import { std } from "hamur/server"

const schema = std.object({ title: std.string({ min: 1, max: 200 }), text: std.string({ max: 5000 }) })

export default defineContentConfig({
  collections: {
    hr: defineCollection({ type: "data", store: "db", expose: false, schema }),
  },
})
