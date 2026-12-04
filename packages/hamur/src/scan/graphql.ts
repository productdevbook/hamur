import { readdir } from "node:fs/promises"
import { join } from "node:path"

export interface GraphQLFiles {
  schemaFiles: string[]
  resolverFiles: string[]
  contextFile?: string
  operationFiles: string[]
}

const IGNORED_FILE = /\.d\.ts$|\.(test|spec)\.[^/]+$/

async function walk(dir: string, prefix = ""): Promise<string[]> {
  let entries
  try {
    entries = await readdir(join(dir, prefix), { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const files: string[] = []
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) files.push(...(await walk(dir, rel)))
    else if (entry.isFile()) files.push(rel)
  }
  return files
}

const byPath = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** The GraphQL files under `server/graphql/` and `app/graphql/`, each list sorted by path. */
export async function scanGraphQL({ serverDir, srcDir }: { serverDir: string; srcDir: string }): Promise<GraphQLFiles> {
  const [server, app] = await Promise.all([walk(join(serverDir, "graphql")), walk(join(srcDir, "graphql"))])
  const absolute = (dir: string, files: string[]) =>
    files
      .filter((file) => !IGNORED_FILE.test(file))
      .sort(byPath)
      .map((file) => join(dir, file))
  const serverFiles = server.filter((file) => !IGNORED_FILE.test(file))
  const context = serverFiles.find((file) => file === "context.ts")
  return {
    schemaFiles: absolute(
      join(serverDir, "graphql"),
      serverFiles.filter((file) => file.endsWith(".graphql")),
    ),
    resolverFiles: absolute(
      join(serverDir, "graphql"),
      serverFiles.filter((file) => file.endsWith(".resolver.ts")),
    ),
    ...(context ? { contextFile: join(serverDir, "graphql", context) } : {}),
    operationFiles: absolute(
      join(srcDir, "graphql"),
      app.filter((file) => file.endsWith(".graphql")),
    ),
  }
}

/** The `.graphql` files under `server/graphql/`, for the warning when `server.graphql` is off. */
export async function countSchemaFiles({ serverDir }: { serverDir: string }): Promise<number> {
  return (await walk(join(serverDir, "graphql"))).filter((file) => file.endsWith(".graphql")).length
}
