import { dirname, parse, relative, type posix } from "node:path"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E4613 } from "./diagnostics/HAMUR_E4613.ts"

const ABOVE = /^\.\.(?:[\\/]|$)/

/** The nearest folder that holds every one of `dirs`; HAMUR_E4613 when two of them are on different drives, where no folder does. */
export function commonRoot(
  dirs: readonly [string, ...string[]],
  api: Pick<typeof posix, "dirname" | "relative" | "parse"> = { dirname, relative, parse },
): string {
  const [first, ...rest] = dirs
  const drive = (dir: string) => api.parse(dir).root
  const apart = rest.find((dir) => drive(dir).toLowerCase() !== drive(first).toLowerCase())
  if (apart !== undefined) throw new DiagnosticError(HAMUR_E4613, { first: drive(first), second: drive(apart) })
  return rest.reduce((root, dir) => {
    while (ABOVE.test(api.relative(root, dir))) root = api.dirname(root)
    return root
  }, first)
}
