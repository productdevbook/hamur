import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2424 } from "../shared/diagnostics/server/HAMUR_E2424.ts"
import { HAMUR_E2425 } from "../shared/diagnostics/server/HAMUR_E2425.ts"
import { resolveStaticPath } from "../shared/static.ts"
import { stripBase } from "../shared/url.ts"
import { useEvent } from "./context.ts"
import { runtimeInfo } from "./event.ts"

type AssetFiles = (path: string) => Promise<Response | undefined>

let reader: { baseURL: string; read: AssetFiles } | undefined

/** Called by the server entry on presets that hold the public files next to the server (bun, node, static). */
export function setAssetReader(baseURL: string, read: AssetFiles): void {
  reader = { baseURL, read }
}

const notFound = () => new Response(null, { status: 404 })

function decodeDataUrl(url: string): Response {
  const comma = url.indexOf(",")
  if (comma === -1) throw new DiagnosticError(HAMUR_E2424, { problem: "a data: URL needs a comma" })
  const header = url.slice(5, comma).split(";")
  const base64 = header.at(-1)?.toLowerCase() === "base64"
  const type = header[0] === "" || header[0]!.includes("=") ? "text/plain;charset=US-ASCII" : header[0]!
  const payload = decodeURIComponent(url.slice(comma + 1))
  const body = base64 ? Uint8Array.from(atob(payload), (char) => char.charCodeAt(0)) : new TextEncoder().encode(payload)
  return new Response(body, { headers: { "content-type": type } })
}

/** Reads an imported asset URL as a `Response`; a missing file answers 404. */
export async function readAsset(url: string): Promise<Response> {
  if (typeof url !== "string") throw new DiagnosticError(HAMUR_E2424, { problem: "url must be a string" })
  if (url.startsWith("data:")) return decodeDataUrl(url)
  if (!url.startsWith("/") || url.startsWith("//"))
    throw new DiagnosticError(HAMUR_E2424, { problem: `${JSON.stringify(url)} is not an asset URL` })
  const { pathname, search } = new URL(url, "http://asset.invalid")
  if (reader) {
    const below = stripBase(pathname, reader.baseURL)
    const path = below === undefined ? undefined : resolveStaticPath(below)
    return (path === undefined ? undefined : await reader.read(path)) ?? notFound()
  }
  const event = useEvent()
  const binding = (runtimeInfo(event).env as { ASSETS?: { fetch(request: Request): Promise<Response> } } | undefined)
    ?.ASSETS
  if (binding) return binding.fetch(new Request(new URL(`${pathname}${search}`, event.url.origin)))
  return fetch(new URL(`${pathname}${search}`, trustedOrigin(event.runtime.name, event.url.origin)))
}

/** The Host header is the client's, so vercel and netlify use the deployment's own host; `hamur dev` has no other and checks hosts itself. */
function trustedOrigin(runtime: string, requestOrigin: string): string {
  const env = globalThis.process?.env ?? {}
  if (runtime === "vercel") {
    if (!env.VERCEL_URL) throw new DiagnosticError(HAMUR_E2425, { name: "VERCEL_URL", platform: "Vercel" })
    return `https://${env.VERCEL_URL}`
  }
  if (runtime === "netlify" || runtime === "netlify-edge") {
    const deploy =
      runtime === "netlify"
        ? env.DEPLOY_URL
        : (globalThis as { Netlify?: { env: { get(name: string): string | undefined } } }).Netlify?.env.get(
            "DEPLOY_URL",
          )
    if (!deploy) throw new DiagnosticError(HAMUR_E2425, { name: "DEPLOY_URL", platform: "Netlify" })
    return deploy
  }
  return requestOrigin
}
