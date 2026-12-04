import { defineHandler, publish } from "hamur/server"

declare function saveTitle(id: string, title: string): Promise<void>

export const renameDocument = defineHandler({
  async handler({ id, title }: { id: string; title: string }) {
    await saveTitle(id, title)
    await publish(`doc:${id}`, { kind: "renamed", title })
  },
})
