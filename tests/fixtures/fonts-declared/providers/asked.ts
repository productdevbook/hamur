import { appendFileSync } from "node:fs"
import { join } from "node:path"

export default {
  name: "asked",
  async resolveFont(family: string) {
    appendFileSync(join(import.meta.dir, "../asked.txt"), `${family}\n`)
    return undefined
  },
}
