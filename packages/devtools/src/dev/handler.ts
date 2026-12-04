import type { DevHandler, DevtoolsRegistry } from "hamur/kit"
import { panelDocument, PANEL_HEADERS, type PanelConfig } from "../panel/document.ts"
import type { PanelBundle } from "./bundle.ts"

/** A runner-side devtools data route: the methods it answers and its JSON answer, or a `Response` of its own. */
export interface DataRoute {
  method: "GET" | "POST" | Array<"GET" | "POST">
  /** The route also answers `<name>/<segment>`, its `answer` getting the decoded segment. */
  param?: boolean
  answer(request: Request, param?: string): unknown
}

const JSON_HEADERS = {
  "content-type": "application/json",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } })

export const RPC_MAX_BYTES = 1024 * 1024

const NOT_JSON = "The body of a devtools RPC call must be JSON"

/** The body as text, or `undefined` once it passes `RPC_MAX_BYTES`. */
async function readCapped(request: Request): Promise<string | undefined> {
  if (Number(request.headers.get("content-length") ?? 0) > RPC_MAX_BYTES) return undefined
  if (!request.body) return ""
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > RPC_MAX_BYTES) {
      await reader.cancel()
      return undefined
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks))
}

/** `POST api/rpc/<name>`; the function gets the parsed body only, never the request's headers or cookies. */
async function answerRpc(
  rpc: DevtoolsRegistry["rpc"],
  encoded: string,
  request: Request,
  log: (message: string) => void,
): Promise<Response> {
  let name: string
  try {
    name = decodeURIComponent(encoded)
  } catch {
    name = encoded
  }
  const fn = rpc.get(name)
  if (!fn) return json({ error: `No devtools RPC ${JSON.stringify(name)}` }, 404)
  if (request.method !== "POST") return json({ error: "Devtools RPC calls answer POST" }, 405, { allow: "POST" })
  const type = request.headers.get("content-type")
  if (type !== null && type.split(";")[0]!.trim().toLowerCase() !== "application/json")
    return json({ error: NOT_JSON }, 400)
  const text = await readCapped(request)
  if (text === undefined) return json({ error: `The body of a devtools RPC call is over ${RPC_MAX_BYTES} bytes` }, 413)
  if (text !== "" && type === null) return json({ error: NOT_JSON }, 400)
  let args: unknown
  try {
    args = text === "" ? undefined : JSON.parse(text)
  } catch {
    return json({ error: NOT_JSON }, 400)
  }
  let result: unknown
  try {
    result = await fn.call(args)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    log(`devtools RPC ${name} threw: ${message}`)
    return json({ error: message }, 500)
  }
  let body: string
  try {
    body = JSON.stringify({ result })
  } catch (error) {
    return json(
      {
        error: `devtools RPC ${name} returned a value that is not JSON (${error instanceof Error ? error.message : String(error)})`,
      },
      500,
    )
  }
  return new Response(body, { headers: JSON_HEADERS })
}

/** A name the runner does not answer goes on to the server process, whose doors hold the server-side routes and answer an unknown name 404. */
async function answerDataRoute(
  routes: Record<string, DataRoute>,
  name: string,
  request: Request,
): Promise<Response | undefined> {
  let route = Object.hasOwn(routes, name) ? routes[name] : undefined
  let param: string | undefined
  if (!route) {
    const slash = name.indexOf("/")
    const parent = slash < 0 ? undefined : name.slice(0, slash)
    const parentRoute = parent !== undefined && Object.hasOwn(routes, parent) ? routes[parent] : undefined
    if (!parentRoute?.param) return undefined
    route = parentRoute
    param = name.slice(slash + 1)
    try {
      param = decodeURIComponent(param)
    } catch {}
  }
  const methods: string[] = Array.isArray(route.method) ? route.method : [route.method]
  if (!methods.includes(request.method))
    return json({ error: `Devtools data route ${JSON.stringify(name)} answers ${methods.join(", ")}` }, 405, {
      allow: methods.join(", "),
    })
  const answer = await route.answer(request, param)
  return answer instanceof Response ? answer : json(answer)
}

/** The module's dev handler of `<baseURL>_hamur/devtools/`: the panel document, its bundle and the runner-side `api/*`. */
export function createDevtoolsHandler(options: {
  config: PanelConfig
  bundle: PanelBundle
  routes: Record<string, DataRoute>
  rpc: DevtoolsRegistry["rpc"]
  log: (message: string) => void
}): DevHandler {
  const prefix = `${options.config.baseURL}_hamur/devtools`
  return async (request) => {
    const { pathname } = new URL(request.url)
    if (pathname !== prefix && !pathname.startsWith(`${prefix}/`)) return undefined
    const rest = pathname.slice(prefix.length + 1)
    if (rest.startsWith("api/rpc/")) return answerRpc(options.rpc, rest.slice("api/rpc/".length), request, options.log)
    if (rest.startsWith("api/")) return answerDataRoute(options.routes, rest.slice("api/".length), request)
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response(null, { status: 405, headers: { allow: "GET, HEAD", "cache-control": "no-store" } })
    const built = await options.bundle.build()
    if (rest === "")
      return new Response(panelDocument(options.config, "error" in built ? built.error : undefined), {
        headers: PANEL_HEADERS,
      })
    if ("error" in built)
      return new Response(built.error, {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      })
    const file = built.files.get(rest)
    if (!file)
      return new Response(`No devtools file ${JSON.stringify(rest)}`, {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      })
    return new Response(file, {
      headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
    })
  }
}
