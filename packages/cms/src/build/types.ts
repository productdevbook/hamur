import { join, relative } from "node:path"
import { addTypeTemplate, DiagnosticError, slashPath, type HamurContext } from "hamur/kit"
import { HAMUR_E7124 } from "../diagnostics/HAMUR_E7124.ts"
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

/** The first line of a file `hamur cms pull` wrote. */
const PULLED = "// Written by hamur cms pull"

/** What a pull of no collection writes: a key that is no name, so `queryCollection(event, name)` is closed also when `content.config.ts` has none. */
const NO_NAMES = `declare const pulled: unique symbol

declare module "@hamur/content" {
  interface HamurRunTimeCollections {
    [pulled]: never
  }
}
`

/** `.hamur/types/cms.d.ts` as a pull writes it: the item of each of `collections`, which `queryCollection(event, name)` gives its query. */
export function collectionTypes(collections: readonly SiteCollection[]): string {
  const head = [PULLED, 'import type {} from "@hamur/cms"', 'import type {} from "@hamur/content"', ""]
  if (!collections.length) return [...head, NO_NAMES].join("\n")
  return [
    ...head,
    'declare module "@hamur/content" {',
    "  interface HamurRunTimeCollections {",
    ...collections.map(
      ({ name, schema }) =>
        `    ${name}: { id: string; collection: ${JSON.stringify(name)}; path?: string; locale?: string; body?: unknown } & (${typeOfSchema(schema)})`,
    ),
    "  }",
    "}",
    "",
  ].join("\n")
}

/** Every name `content.config.ts` does not hold is a `CmsEntry`: with tenants, whose sites each make collections of their own, and until a pull names those of the site. */
const OPEN_TYPES = `import type { CmsEntry } from "@hamur/cms"
import type {} from "@hamur/content"

declare module "@hamur/content" {
  interface HamurRunTimeCollections {
    [name: string]: CmsEntry
  }
}
`

/** The file `hamur cms pull` wrote, kept as it is, so a name it does not hold is a type error; `OPEN_TYPES` without one and with tenants. */
export function setupTypes({ tenancy }: ResolvedCmsOptions, hamur: HamurContext): void {
  addTypeTemplate({
    filename: FILE,
    getContents: async () => {
      const file = Bun.file(typesFile(hamur))
      const written = tenancy === false && (await file.exists()) ? await file.text() : ""
      return written.startsWith(PULLED) ? written : OPEN_TYPES
    },
  })
}

/** The body of `hamur cms pull`: the types of the collections the base site made in the admin, from their stored schemas. */
export async function pullTypes(
  { tenancy, connection }: ResolvedCmsOptions,
  hamur: HamurContext,
  out: (line: string) => void,
): Promise<number> {
  if (tenancy !== false) throw new DiagnosticError(HAMUR_E7124, {})
  const { commandDatabases } = (await import(dbCli(hamur))) as { commandDatabases: CommandDatabases }
  const databases = commandDatabases(hamur)!
  try {
    const app = Object.keys(await contentCollections(hamur.options.rootDir))
    const collections = await listCollections(databases.use(connection), "base", app)
    await Bun.write(typesFile(hamur), collectionTypes(collections))
    const shown = slashPath(relative(hamur.options.rootDir, typesFile(hamur)))
    out(
      collections.length
        ? `Wrote ${shown}: ${collections.map(({ name }) => name).join(", ")}`
        : `Wrote ${shown}; the site has no collection made in the admin`,
    )
    return 0
  } finally {
    await databases.close()
  }
}
