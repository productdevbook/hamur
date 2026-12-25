import { Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2152 } from "../shared/diagnostics/server/HAMUR_E2152.ts"
import { HAMUR_E2153 } from "../shared/diagnostics/server/HAMUR_E2153.ts"
import { isRefusedMethod, notImplemented } from "../shared/refused-method.ts"
import { requireNode } from "../shared/runtimes.ts"
import type { AppHandler } from "./bun.ts"
import { isText, finish, platformCalls } from "./lambda-shared.ts"

type Values = Record<string, string | undefined | null>
type MultiValues = Record<string, string[] | undefined | null>

/** The fields of an API Gateway v1 (REST), API Gateway v2 (HTTP API) or Function URL event that the converter reads. */
export interface LambdaEvent {
  version?: string
  httpMethod?: string
  path?: string
  rawPath?: string
  rawQueryString?: string
  cookies?: string[]
  headers?: Values | null
  multiValueHeaders?: MultiValues | null
  queryStringParameters?: Values | null
  multiValueQueryStringParameters?: MultiValues | null
  requestContext?: {
    domainName?: string
    http?: { method?: string; sourceIp?: string }
    identity?: { sourceIp?: string | null }
  }
  body?: string | null
  isBase64Encoded?: boolean
}

export interface LambdaContext {
  callbackWaitsForEmptyEventLoop?: boolean
}

export interface LambdaResult {
  statusCode: number
  headers: Record<string, string>
  multiValueHeaders?: Record<string, string[]>
  cookies?: string[]
  body: string
  isBase64Encoded: boolean
}

export type EventVersion = "1.0" | "2.0"

interface LambdaMetadata {
  statusCode: number
  headers: Record<string, string>
  cookies?: string[]
}

interface AwsLambdaGlobal {
  streamifyResponse<Args extends unknown[]>(
    handler: (
      event: LambdaEvent,
      stream: NodeJS.WritableStream,
      context: LambdaContext,
      ...rest: Args
    ) => Promise<void>,
  ): unknown
  HttpResponseStream: { from(stream: NodeJS.WritableStream, metadata: LambdaMetadata): NodeJS.WritableStream }
}

const NO_BODY = new Set(["GET", "HEAD"])

export function eventVersion(event: LambdaEvent): EventVersion {
  if (event.version === "2.0" || event.requestContext?.http) return "2.0"
  if (event.httpMethod !== undefined) return "1.0"
  throw new DiagnosticError(HAMUR_E2152, {
    event: "Lambda event",
    expected: "an API Gateway REST (v1), API Gateway HTTP API (v2) or Function URL event",
  })
}

function requestHeaders(event: LambdaEvent, version: EventVersion): Headers {
  const headers = new Headers()
  const add = (name: string, value: string) => {
    try {
      headers.append(name, value)
    } catch {
      // a name or value the Fetch API refuses is dropped, as a gateway would
    }
  }
  if (version === "1.0" && event.multiValueHeaders) {
    for (const [name, values] of Object.entries(event.multiValueHeaders))
      for (const value of values ?? []) add(name, value)
  } else {
    for (const [name, value] of Object.entries(event.headers ?? {})) if (typeof value === "string") add(name, value)
  }
  if (version === "2.0" && event.cookies?.length) headers.set("cookie", event.cookies.join("; "))
  return headers
}

function searchOf(event: LambdaEvent, version: EventVersion): string {
  if (version === "2.0") return (event.rawQueryString ?? "").replace(/^\?/, "")
  const params = new URLSearchParams()
  const multi = event.multiValueQueryStringParameters
  if (multi)
    for (const [name, values] of Object.entries(multi)) for (const value of values ?? []) params.append(name, value)
  else
    for (const [name, value] of Object.entries(event.queryStringParameters ?? {}))
      if (typeof value === "string") params.append(name, value)
  return params.toString()
}

const methodOf = (event: LambdaEvent, version: EventVersion): string =>
  ((version === "2.0" ? event.requestContext?.http?.method : event.httpMethod) ?? "GET").toUpperCase()

/** The `Request` of an event, and the client address the event carries. */
export function toRequest(event: LambdaEvent): { request: Request; version: EventVersion; address?: string } {
  const version = eventVersion(event)
  const headers = requestHeaders(event, version)
  const method = methodOf(event, version)
  const path = (version === "2.0" ? event.rawPath : event.path) || "/"
  const host = headers.get("host") ?? event.requestContext?.domainName ?? "localhost"
  const protocol = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https"
  const search = searchOf(event, version)
  const url = `${protocol}://${host}${path.startsWith("/") ? path : `/${path}`}${search ? `?${search}` : ""}`
  const init: RequestInit = { method, headers }
  if (!NO_BODY.has(method) && event.body)
    init.body = event.isBase64Encoded ? Buffer.from(event.body, "base64") : event.body
  const address = version === "2.0" ? event.requestContext?.http?.sourceIp : event.requestContext?.identity?.sourceIp
  return { request: new Request(url, init), version, address: address ?? undefined }
}

function plainHeaders(headers: Headers): Record<string, string> {
  const plain: Record<string, string> = {}
  for (const [name, value] of headers) if (name !== "set-cookie") plain[name] = value
  return plain
}

/** The answer in the event's own shape: v2 and Function URLs get `cookies`, v1 gets `multiValueHeaders["set-cookie"]`; a body that is not text goes out base64. */
export async function fromResponse(response: Response, version: EventVersion): Promise<LambdaResult> {
  const cookies = response.headers.getSetCookie()
  const bytes = new Uint8Array(await response.arrayBuffer())
  const text = isText(response.headers)
  const result: LambdaResult = {
    statusCode: response.status,
    headers: plainHeaders(response.headers),
    body: !bytes.length ? "" : text ? new TextDecoder().decode(bytes) : Buffer.from(bytes).toString("base64"),
    isBase64Encoded: bytes.length > 0 && !text,
  }
  if (cookies.length) {
    if (version === "2.0") result.cookies = cookies
    else result.multiValueHeaders = { "set-cookie": cookies }
  }
  return result
}

/** The app's answer to an event, or the 501 of a refused method, which no `Request` can have. */
function answered(handler: AppHandler, event: LambdaEvent) {
  const version = eventVersion(event)
  if (isRefusedMethod(methodOf(event, version)))
    return { version, response: Promise.resolve(notImplemented()), settle: async () => {} }
  const { request, address } = toRequest(event)
  return { version, ...platformCalls(handler, request, address) }
}

function streamed(handler: AppHandler) {
  const lambda = (globalThis as { awslambda?: AwsLambdaGlobal }).awslambda
  if (!lambda) throw new DiagnosticError(HAMUR_E2153, {})
  return lambda.streamifyResponse(async (event: LambdaEvent, responseStream: NodeJS.WritableStream) => {
    const call = answered(handler, event)
    return finish(
      call.response.then(async (response) => {
        const cookies = response.headers.getSetCookie()
        const metadata: LambdaMetadata = {
          statusCode: response.status,
          headers: plainHeaders(response.headers),
          ...(cookies.length ? { cookies } : {}),
        }
        const out = lambda.HttpResponseStream.from(responseStream, metadata)
        // Lambda sends the metadata with the first write and never on `end`, so an answer without a body needs one.
        out.write("")
        if (response.body) await pipeline(Readable.fromWeb(response.body as never), out as never)
        else out.end()
      }),
      call.settle,
    )
  })
}

function buffered(handler: AppHandler) {
  return async (event: LambdaEvent, _context?: LambdaContext): Promise<LambdaResult> => {
    const call = answered(handler, event)
    return finish(
      call.response.then((response) => fromResponse(response, call.version)),
      call.settle,
    )
  }
}

/** The aws-lambda preset entry: `{ handler }`; it serves no public file and opens no listener. */
export default function serve(handler: AppHandler, options: { awsLambda?: { streaming?: boolean } } = {}) {
  requireNode()
  return { handler: options.awsLambda?.streaming ? streamed(handler) : buffered(handler) }
}
