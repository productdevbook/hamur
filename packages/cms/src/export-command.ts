import { DiagnosticError } from "hamur/kit"
import { HAMUR_E7130 } from "./diagnostics/HAMUR_E7130.ts"
import { HAMUR_E7131 } from "./diagnostics/HAMUR_E7131.ts"
import type { ListedExports } from "./server/export.ts"

export interface ExportCommand {
  /** The file the archive is written to. */
  to?: string
  /** The URL of the site, `app.baseURL` included. */
  site?: string
  token?: string
  out(line: string): void
}

/** How often the site is asked whether its archive is there, and how long at most. */
const POLL_MS = 2000
const PATIENCE_MS = 3_600_000

const siteOf = (site: string | undefined): URL | undefined => {
  const url = site === undefined ? null : URL.parse(site)
  return url && /^https?:$/.test(url.protocol) ? url : undefined
}

/** `hamur cms export`: asks the site for an archive with an access token, waits until it is there and writes it to a file. */
export async function exportSite(
  { to, site, token, out }: ExportCommand,
  adminPath: string,
  pollMs: number = POLL_MS,
): Promise<number> {
  const url = siteOf(site)
  if (!to || !token || !url) throw new DiagnosticError(HAMUR_E7130, {})
  const fail = (problem: string) => new DiagnosticError(HAMUR_E7131, { site: url.origin, problem })
  const api = `${url.origin}${url.pathname.replace(/\/+$/, "")}${adminPath}/api/exports`
  const ask = async (address: string, init: RequestInit = {}): Promise<Response> => {
    const response = await fetch(address, init).catch((error: unknown) => {
      throw fail(`did not answer: ${error instanceof Error ? error.message : String(error)}`)
    })
    if (response.ok) return response
    const body = (await response.json().catch(() => undefined)) as { message?: unknown } | undefined
    throw fail(`answered ${response.status}${typeof body?.message === "string" ? `: ${body.message}` : ""}`)
  }
  const authorization = `Bearer ${token}`
  const asked = await ask(api, {
    method: "POST",
    headers: { authorization, "content-type": "application/json" },
    body: "{}",
  })
  const { name } = (await asked.json()) as { name: string }
  const until = Date.now() + PATIENCE_MS
  for (;;) {
    const listed = (await (await ask(api, { headers: { authorization } })).json()) as ListedExports
    const made = listed.items.find((item) => item.name === name)
    if (made) {
      await Bun.write(to, await ask(new URL(made.url, url).href))
      out(`Wrote ${to}`)
      return 0
    }
    if (listed.failed === name) throw fail("could not make the export; its server's log says why")
    if (Date.now() > until) throw fail("did not finish the export in an hour")
    await Bun.sleep(pollMs)
  }
}
