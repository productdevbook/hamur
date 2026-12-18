import { join } from "node:path"
import { addTypeTemplate, DiagnosticError, type HamurContext } from "hamur/kit"
import { HAMUR_E7121 } from "../diagnostics/HAMUR_E7121.ts"
import { listCollections, type SiteCollection } from "../server/collections.ts"
import { typeOfSchema } from "../server/json-schema.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { dbCli } from "./db.ts"
import { contentCollections } from "./search.ts"

const FILE = "cms.d.ts"

type CommandDatabases = (
  hamur: HamurContext,
) => { use(name: string): import("@hamur/db").Database; close(): Promise<void> } | undefined

const typesFile = (hamur: HamurContext) => join(hamur.options.buildDir, "types", FILE)

/** `.hamur/types/cms.d.ts`: the item of each of `collections`, which `queryCollection(event, name)` gives its query. */
export function collectionTypes(collections: readonly SiteCollection[]): string {
  const head = ['import type {} from "@hamur/cms"', 'import type {} from "@hamur/content"', ""]
  if (!collections.length) return [...head, "export {}", ""].join("\n")
  return [
    ...head,
    'declare module "@hamur/content" {',
    "  interface HamurRunTimeCollections {",
    ...collections.map(
      ({ name, schema }) =>
        `    ${name}: { id: string; path?: string; locale?: string; body?: unknown } & ${typeOfSchema(schema)}`,
    ),
    "  }",
    "}",
    "",
  ].join("\n")
}

/** With tenants, where each site makes collections of its own, every name `content.config.ts` does not hold is read as `CmsEntry`. */
const OPEN_TYPES = `import type { CmsEntry } from "@hamur/cms"
import type {} from "@hamur/content"

declare module "@hamur/content" {
  interface HamurRunTimeCollections {
    [name: string]: CmsEntry
  }
}
`

/** With tenants `OPEN_TYPES`, else the file `hamur cms pull` wrote, kept as it is: a name it does not hold is a type error. */
export function setupTypes({ tenancy }: ResolvedCmsOptions, hamur: HamurContext): void {
  addTypeTemplate({
    filename: FILE,
    getContents: async () => {
      if (tenancy !== false) return OPEN_TYPES
      const file = Bun.file(typesFile(hamur))
      return (await file.exists()) ? file.text() : collectionTypes([])
    },
  })
}

/** The body of `hamur cms pull`: the types of the collections the base site made in the admin, from their stored schemas. */
export async function pullTypes(
  { tenancy, connection }: ResolvedCmsOptions,
  hamur: HamurContext,
  out: (line: string) => void,
): Promise<number> {
  if (tenancy !== false) throw new DiagnosticError(HAMUR_E7121, {})
  const { commandDatabases } = (await import(dbCli(hamur))) as { commandDatabases: CommandDatabases }
  const databases = commandDatabases(hamur)!
  try {
    const app = Object.keys(await contentCollections(hamur.options.rootDir))
    const collections = await listCollections(databases.use(connection), "base", app)
    await Bun.write(typesFile(hamur), collectionTypes(collections))
    out(
      collections.length
        ? `Wrote .hamur/types/${FILE}: ${collections.map(({ name }) => name).join(", ")}`
        : `Wrote .hamur/types/${FILE}; the site has no collection made in the admin`,
    )
    return 0
  } finally {
    await databases.close()
  }
}
