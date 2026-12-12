import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { type BuildTarget } from "../vfs.ts"
import { redirectEntries } from "../../config/redirects.ts"
import { redirectKey } from "../../shared/redirects.ts"

const q = JSON.stringify

/** `#hamur/redirects`: the redirects file as a `Map` of `redirectKey` to `{ to, status }`, which the handler answers before every route rule; empty on the client. */
function redirectsModule({ options }: HamurContext, target: BuildTarget): string {
  const entries =
    target === "client"
      ? []
      : redirectEntries(options).map(({ from, to, status }) => [
          redirectKey(from, options.app.caseSensitive),
          { to, status },
        ])
  return `export default new Map(${q(entries)});\n`
}

export default {
  id: "#hamur/redirects",
  source: (hamur) => (target) => redirectsModule(hamur, target),
} satisfies VirtualModuleSpec
