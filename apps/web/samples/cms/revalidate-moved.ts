import type { CmsEntryEvent } from "@hamur/cms"
import { defineListener, revalidatePath } from "hamur/server"

export default defineListener({
  on: "cms.published",
  async run({ path, previousPaths }: CmsEntryEvent) {
    for (const address of [path, ...previousPaths]) if (address !== null) await revalidatePath(address)
  },
})
