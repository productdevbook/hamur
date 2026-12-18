import { join } from "node:path"
import { addTypeTemplate, DiagnosticError, type HamurContext } from "hamur/kit"
import { HAMUR_E7121 } from "../diagnostics/HAMUR_E7121.ts"
import { listCollections, type SiteCollection } from "../server/collections.ts"
import { typeOfSchema } from "../server/json-schema.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { dbCli } from "./db.ts"
import { contentCollections } from "./search.ts"

const FILE = "cms.d.ts"

type PrerenderDatabases = (
  hamur: HamurContext,
) => Promise<{ use(name: string): import("@hamur/db").Database; close(): Promise<void> } | undefined>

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

/** The type file `hamur cms pull` writes, kept as it wrote it; with tenants no collection of one site is typed. */
export function setupTypes({ tenancy }: ResolvedCmsOptions, hamur: HamurContext): void {
  addTypeTemplate({
    filename: FILE,
    getContents: async () => {
      const file = Bun.file(typesFile(hamur))
      return tenancy === false && (await file.exists()) ? file.text() : collectionTypes([])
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
  const { prerenderDatabases } = (await import(dbCli(hamur))) as { prerenderDatabases: PrerenderDatabases }
  const databases = (await prerenderDatabases(hamur))!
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
