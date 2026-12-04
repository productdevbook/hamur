import { addDevtoolsTab, createResolver, defineModule, extendDevtoolsRpc, useDevChannel } from "hamur/kit"

export default defineModule({
  meta: { name: "notes" },
  setup() {
    const resolver = createResolver(import.meta.url)
    const notes: string[] = []

    addDevtoolsTab({
      name: "notes",
      title: "Notes",
      icon: "N",
      view: { type: "module", entry: resolver.resolve("./notes-view.ts") },
    })

    extendDevtoolsRpc("notes:list", () => notes)
    extendDevtoolsRpc<{ text: string }, number>("notes:add", ({ text }) => {
      notes.push(text)
      useDevChannel().send("notes:changed", { count: notes.length }, "devtools")
      return notes.length
    })
  },
})
