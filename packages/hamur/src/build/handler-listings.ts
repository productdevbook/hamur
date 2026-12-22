import { kitState } from "../kit/context.ts"
import { scanGraphQL } from "../scan/graphql.ts"
import type { HamurContext } from "./context.ts"
import { doorPath, pathFile } from "./door.ts"
import type { DoorExport, DoorTable } from "./functions.ts"
import { jsxOf, mask, parseImports } from "./source-scan.ts"

/** The names a file holds a handler under: its own `const`, and what `from` of an import gives. */
type Names = (from: { specifier: string; imported: string }) => boolean

const blank = (code: string, start: number, end: number) =>
  code.slice(0, start) + code.slice(start, end).replace(/[^\n]/g, " ") + code.slice(end)

/** Whether masked `code` hands `name` on: a call, a key, a declaration and a `typeof` do not. */
function handsOn(code: string, name: string): boolean {
  const used = new RegExp(`(?<![\\w$.])${name.replace(/[$.]/g, "\\$&")}(?![\\w$])(?!\\s*(?:\\(|=(?!=)))`, "g")
  return [...code.matchAll(used)].some(({ index }) => {
    const before = code.slice(0, index).trimEnd()
    if (/(?<![\w$])typeof$/.test(before)) return false
    return !(/[{,]$/.test(before) && /^\s*:/.test(code.slice(index + name.length)))
  })
}

/** Whether `source` hands a handler on as a value, `own` being its name where the file defines it. */
function handsOnHandler(source: string, file: string, gives: Names, own?: string): boolean {
  const masked = mask(source, { jsx: jsxOf(file) })
  let code = masked
  const names = own === undefined ? [] : [own]
  for (const { start, end, specifier, bindings, typeOnly } of parseImports(source, masked)) {
    code = blank(code, start, end)
    if (typeOnly) continue
    for (const { kind, imported, local } of bindings) {
      if (kind === "named" && gives({ specifier, imported })) names.push(local)
      if (kind !== "namespace") continue
      const members = new Set(
        [...masked.matchAll(new RegExp(`(?<![\\w$.])${local.replace(/\$/g, "\\$")}\\s*\\.\\s*([\\w$]+)`, "g"))].map(
          ([, member]) => member!,
        ),
      )
      for (const member of members) if (gives({ specifier, imported: member })) names.push(`${local}.${member}`)
    }
  }
  for (const { index, 0: text } of code.matchAll(/(?<![\w$.])export\s*\{[^}]*\}/g))
    code = blank(code, index, index + text.length)
  return names.some((name) => handsOn(code, name))
}

/** What of the app answers a request with a handler that has no route of its own, and hands `handler` on: `the MCP endpoint of server/mcp.ts`. */
export async function listingOf(
  hamur: HamurContext,
  table: DoorTable,
  handler: DoorExport,
  shown: (file: string) => string,
  doorExport: (file: string, from: { specifier: string; imported: string }) => DoorExport | undefined,
): Promise<string | undefined> {
  const { id } = handler.handler
  const { server, serverDir, srcDir } = hamur.options
  const endpoints = [...table.files.values()].flatMap(({ file, exports }) => [
    ...(exports.some(({ mcp }) => mcp) ? [{ file, what: "the MCP endpoint" }] : []),
    ...(exports.some(({ jsonRpc }) => jsonRpc) ? [{ file, what: "the JSON-RPC route" }] : []),
  ])
  const resolvers =
    server.graphql === false
      ? []
      : [
          ...(await scanGraphQL({ serverDir, srcDir })).resolverFiles,
          ...kitState(hamur).graphql.map(({ resolvers }) => resolvers),
        ].map((file) => ({ file, what: "a GraphQL resolver" }))
  for (const { file, what } of [...endpoints, ...resolvers]) {
    const source = await Bun.file(file)
      .text()
      .catch(() => "")
    const gives: Names = (from) => {
      const base = doorPath(file, from.specifier)
      const target = base === undefined ? undefined : pathFile(base)
      if (target === undefined) return doorExport(file, from)?.handler.id === id
      return (
        table.doors.get(target)?.find(({ name }) => name === from.imported)?.handler.id === id ||
        (target === handler.file && from.imported === handler.exported)
      )
    }
    const own = file === handler.file ? (handler.handler.local ?? handler.handler.export) : undefined
    if (handsOnHandler(source, file, gives, own)) return `${what} of ${shown(file)}`
  }
  return undefined
}
