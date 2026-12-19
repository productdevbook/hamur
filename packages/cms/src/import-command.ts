import { DiagnosticError } from "hamur/kit"
import { pinnedFetch } from "hamur/server/internal"
import { HAMUR_E7132 } from "./diagnostics/HAMUR_E7132.ts"
import { HAMUR_E7133 } from "./diagnostics/HAMUR_E7133.ts"
import { HAMUR_E7134 } from "./diagnostics/HAMUR_E7134.ts"
import { HAMUR_E7135 } from "./diagnostics/HAMUR_E7135.ts"
import type { Send } from "./import/download.ts"
import { createSite } from "./import/site.ts"
import { importWordPress, printable, TYPES } from "./import/wordpress.ts"
import { LOOPBACK, siteOf } from "./site-option.ts"

export interface ImportCommand {
  /** What the file is; `wxr` is the export of WordPress. */
  format?: string
  /** The file that is read. */
  file?: string
  /** The URL of the site, `app.baseURL` included. */
  to?: string
  token?: string
  /** `post=articles`: the collection a type of WordPress goes to. */
  map?: string[]
  /** `posts=/blog`: what the paths of a collection start with. */
  path?: string[]
  /** Reads the file and reports, and asks no site anything. */
  dryRun?: boolean
  out(line: string): void
}

/** The pairs `given` to an option, each of the form `name=value`. */
function pairsOf(option: "map" | "path", given: readonly string[], value: RegExp): Map<string, string> {
  const form =
    option === "map" ? "<type>=<collection>, such as post=articles" : "<collection>=<path>, such as posts=/blog"
  return new Map(
    given.map((pair): [string, string] => {
      const at = pair.indexOf("=")
      const [name, to] = [pair.slice(0, at), pair.slice(at + 1)]
      if (at < 1 || !value.test(to))
        throw new DiagnosticError(HAMUR_E7135, { option, form, value: JSON.stringify(pair) })
      return [name, to]
    }),
  )
}

/** `hamur cms import wxr`: writes what a WordPress export holds to a site, with an access token. */
export async function importSite(
  { format, file, to, token, map = [], path = [], dryRun = false, out }: ImportCommand,
  adminPath: string,
  fetchFile: Send | undefined = pinnedFetch(),
): Promise<number> {
  const url = siteOf(to)
  if (format !== "wxr" || !file || !(dryRun || (url && token))) throw new DiagnosticError(HAMUR_E7132, {})
  const types = new Map([...TYPES, ...pairsOf("map", map, /^[a-z][a-z0-9]{0,63}$/i)])
  if (types.has("attachment"))
    throw new DiagnosticError(HAMUR_E7135, {
      option: "map",
      form: "a type but attachment, whose files go to the media library",
      value: JSON.stringify(`attachment=${types.get("attachment")}`),
    })
  const prefixes = new Map(
    [...pairsOf("path", path, /^\/(?![/\\])[^?#\\]*$/)].map(
      ([name, start]) => [name, start.replace(/\/+$/, "")] as const,
    ),
  )
  const failFile = (problem: string) => new DiagnosticError(HAMUR_E7133, { file: printable(file), problem })
  const failSite = (problem: string) =>
    new DiagnosticError(HAMUR_E7134, { site: url?.origin ?? "", problem: printable(problem) })
  const source = Bun.file(file)
  if (!(await source.exists())) throw failFile("is not there")
  if (!dryRun && url!.protocol === "http:" && !LOOPBACK.includes(url!.hostname))
    throw failSite("is not https; an access token is sent over plain http only to localhost, 127.0.0.1 and [::1]")
  return importWordPress({
    read: () => source.stream(),
    types,
    prefixes,
    site: dryRun
      ? undefined
      : createSite({
          url: `${url!.origin}${url!.pathname.replace(/\/+$/, "")}`,
          adminPath,
          token: token!,
          fail: failSite,
        }),
    send: fetchFile ?? (async () => Promise.reject(failFile("needs a system that resolves host names"))),
    out,
    failFile,
    failSite,
  })
}
