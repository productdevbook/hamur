import { join } from "node:path"

const packages = join(import.meta.dir, "../../../..")

/** The test pages import a UI library the way its adapter does: from the adapter's own `node_modules`. */
export const peer = (library: string, adapter: string): Promise<unknown> =>
  import(Bun.resolveSync(library, join(packages, `adapter-${adapter}`)))
