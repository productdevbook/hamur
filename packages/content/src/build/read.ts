import { dirname } from "node:path"
import { addTemplate, DiagnosticError, hasModule, runtimeName, useInstalledModules, type HamurContext } from "hamur/kit"
import { HAMUR_E5399 } from "../diagnostics/HAMUR_E5399.ts"
import { HAMUR_E5400 } from "../diagnostics/HAMUR_E5400.ts"
import { isOpen } from "../runtime/grant.ts"
import type { CollectionDefinition, ContentConfig } from "../types.ts"

/** The collections whose `read` is not `"everyone"`: nothing the build writes for every visitor may hold an entry of one. */
export const closedCollections = (config: ContentConfig): Array<[string, CollectionDefinition]> =>
  Object.entries(config.collections).filter(([, collection]) => !isOpen(collection))

/** The modules that decide a `read`, by its value. */
const NEEDS = {
  signedIn: { module: "@hamur/auth", text: "needs @hamur/auth; add auth() to use" },
  policy: { module: "@hamur/cms", text: "needs @hamur/cms, whose policies decide it; add cms() to use" },
} as const

/** Checks that the build can keep every closed collection, and adds `#hamur/content/readers`, through which the server asks for the session. */
export function setupRead(config: ContentConfig, hamur: HamurContext): void {
  const closed = closedCollections(config)
  const [first] = closed
  if (first && runtimeName(hamur.options.preset) === "static")
    throw new DiagnosticError(HAMUR_E5400, {
      what: `collection ${JSON.stringify(first[0])}`,
      read: first[1].read!,
      why: ', and the static preset writes files that everyone can read; build with a server preset, or set read "everyone"',
    })
  let auth: string | undefined
  hamur.hooks.hook("modules:done", () => {
    for (const [name, { read }] of closed) {
      const { module, text } = NEEDS[read as keyof typeof NEEDS]
      if (!hasModule(module))
        throw new DiagnosticError(HAMUR_E5399, { name, problem: `: read ${JSON.stringify(read)} ${text}` })
    }
    if (!hasModule("@hamur/auth")) return
    const file = useInstalledModules().find(({ name }) => name === "auth")?.file
    auth = Bun.resolveSync("@hamur/auth/server", file === undefined ? hamur.options.rootDir : dirname(file))
  })
  addTemplate({
    filename: "content/readers",
    server: true,
    getContents: (_hamur, module) =>
      auth === undefined
        ? "export const sessionUser = undefined;\n"
        : `export const sessionUser = async (event) => (await (await import(${JSON.stringify(module.importPath(auth))})).getUserSession(event)).user;\n`,
  })
}
