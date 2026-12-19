import { defineListener, revalidatePath } from "hamur/server"

interface Moved {
  path: string | null
  previousPaths: string[]
}

export default defineListener({
  on: "cms.published",
  async run({ path, previousPaths }: Moved) {
    for (const address of [path, ...previousPaths]) if (address !== null) await revalidatePath(address)
  },
})
