import { stat } from "node:fs/promises"
import { DiagnosticError } from "hamur/kit"
import { pinnedFetch } from "hamur/server/internal"
import { HAMUR_E7132 } from "./diagnostics/HAMUR_E7132.ts"
import { HAMUR_E7133 } from "./diagnostics/HAMUR_E7133.ts"
import { HAMUR_E7134 } from "./diagnostics/HAMUR_E7134.ts"
import { HAMUR_E7135 } from "./diagnostics/HAMUR_E7135.ts"
import { importArchive } from "./import/archive.ts"
import type { Send } from "./import/download.ts"
import { importMarkdown } from "./import/markdown.ts"
import { printable } from "./import/report.ts"
import { createSite } from "./import/site.ts"
import { tarBytes } from "./import/untar.ts"
import { importWordPress, TYPES } from "./import/wordpress.ts"
import { LOOPBACK, siteOf } from "./site-option.ts"

export interface ImportCommand {
  /** What is read: `wxr`, the export of WordPress, `markdown`, a folder, or `archive`, the file of `hamur cms export`. */
  format?: string
  /** The file or the folder that is read. */
  file?: string
  /** The URL of the site, `app.baseURL` included. */
  to?: string
  token?: string
  /** `markdown`: the collection of every file. */
  collection?: string
  /** `post=articles`: the collection a type of WordPress, or a folder of Markdown files, goes to. */
  map?: string[]
  /** `posts=/blog`: what the paths of a collection start with. */
  path?: string[]
  /** Reads the file and reports, and asks no site anything. */
  dryRun?: boolean
  out(line: string): void
}

const COLLECTION = /^[a-z][a-z0-9]{0,63}$/i

const FORMS = {
  wxr: { map: "<type>=<collection>, such as post=articles", path: "<collection>=<path>, such as posts=/blog" },
  markdown: { map: "<folder>=<collection>, such as blog=posts", path: "<collection>=<path>, such as posts=/blog" },
} as const

const wrong = (option: string, form: string, value: string) => new DiagnosticError(HAMUR_E7135, { option, form, value })

/** The pairs `given` to an option, each of the form `name=value`. */
function pairsOf(option: "map" | "path", form: string, given: readonly string[], value: RegExp): Map<string, string> {
  return new Map(
    given.map((pair): [string, string] => {
      const at = pair.indexOf("=")
      const [name, to] = [pair.slice(0, at), pair.slice(at + 1)]
      if (at < 1 || !value.test(to)) throw wrong(option, form, JSON.stringify(pair))
      return [name, to]
    }),
  )
}

/** `hamur cms import`: writes what a WordPress export, a folder of Markdown files or an archive of another site holds to a site, with an access token. */
export async function importSite(
  { format, file, to, token, collection, map = [], path = [], dryRun = false, out }: ImportCommand,
  adminPath: string,
  fetchFile: Send | undefined = pinnedFetch(),
): Promise<number> {
  const url = siteOf(to)
  if ((format !== "wxr" && format !== "markdown" && format !== "archive") || !file || !(dryRun || (url && token)))
    throw new DiagnosticError(HAMUR_E7132, {})
  if (collection !== undefined && (format !== "markdown" || !COLLECTION.test(collection)))
    throw wrong("collection", "a collection, and only for markdown", JSON.stringify(collection))
  if (format === "archive" && (map.length || path.length))
    throw wrong(
      map.length ? "map" : "path",
      "no value for an archive, whose entries keep their collections and paths",
      JSON.stringify((map.length ? map : path)[0]),
    )
  const forms = FORMS[format === "markdown" ? "markdown" : "wxr"]
  const names = pairsOf("map", forms.map, map, COLLECTION)
  if (format === "wxr" && names.has("attachment"))
    throw wrong(
      "map",
      "a type but attachment, whose files go to the media library",
      JSON.stringify(`attachment=${names.get("attachment")}`),
    )
  const prefixes = new Map(
    [...pairsOf("path", forms.path, path, /^\/(?![/\\])[^?#\\]*$/)].map(
      ([name, start]) => [name, start.replace(/\/+$/, "")] as const,
    ),
  )
  const failFile = (problem: string) => new DiagnosticError(HAMUR_E7133, { file: printable(file), problem })
  const failSite = (problem: string) =>
    new DiagnosticError(HAMUR_E7134, { site: url?.origin ?? "", problem: printable(problem) })
  const found = await stat(file).catch(() => undefined)
  if (!found) throw failFile("is not there")
  if (format === "markdown" && !found.isDirectory())
    throw failFile("is no folder; markdown reads a folder of .md files")
  if (format !== "markdown" && !found.isFile()) throw failFile("is no file")
  if (!dryRun && url!.protocol === "http:" && !LOOPBACK.includes(url!.hostname))
    throw failSite("is not https; an access token is sent over plain http only to localhost, 127.0.0.1 and [::1]")
  const site = dryRun
    ? undefined
    : createSite({
        url: `${url!.origin}${url!.pathname.replace(/\/+$/, "")}`,
        adminPath,
        token: token!,
        fail: failSite,
      })
  const send = fetchFile ?? (async () => Promise.reject(failFile("needs a system that resolves host names")))
  if (format === "markdown")
    return importMarkdown({ dir: file, collection, folders: names, prefixes, site, send, out, failFile, failSite })
  const source = Bun.file(file)
  if (format === "archive")
    return importArchive({ read: () => tarBytes(source, failFile), site, out, failFile, failSite })
  return importWordPress({
    read: () => source.stream(),
    types: new Map([...TYPES, ...names]),
    prefixes,
    site,
    send,
    out,
    failFile,
    failSite,
  })
}
