import { defineCollection, defineContentConfig, defineTransformer } from "@hamur/content"

const text = defineTransformer({
  name: "text",
  extensions: [".txt"],
  parse: (file) => ({ title: file.id, body: `# ${file.id}\n\n${file.body}` }),
  transform: (entry) => ({ ...entry, kind: "note" }),
})

export default defineContentConfig({
  collections: { notes: defineCollection({ type: "page", source: "notes/*.txt" }) },
  transformers: [text],
})
