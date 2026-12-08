import type { LambdaEvent, LambdaResult } from "../../packages/hamur/src/presets/aws-lambda.ts"

type Handler = (event: LambdaEvent, context?: object) => Promise<LambdaResult>

/** The API Gateway HTTP API (payload format 2.0) event a gateway would send for `request`. */
export async function httpApiEvent(request: Request): Promise<LambdaEvent> {
  const url = new URL(request.url)
  const headers: Record<string, string> = {}
  const cookies: string[] = []
  for (const [name, value] of request.headers) {
    if (name === "cookie") cookies.push(...value.split("; "))
    else headers[name] = value
  }
  headers.host ??= url.host
  headers["x-forwarded-proto"] ??= url.protocol.slice(0, -1)
  const bytes = new Uint8Array(await request.arrayBuffer())
  return {
    version: "2.0",
    rawPath: url.pathname,
    rawQueryString: url.search.replace(/^\?/, ""),
    cookies: cookies.length ? cookies : undefined,
    headers,
    requestContext: {
      domainName: url.host,
      http: { method: request.method, sourceIp: "192.0.2.1" },
    },
    body: bytes.length ? Buffer.from(bytes).toString("base64") : undefined,
    isBase64Encoded: bytes.length > 0,
  }
}

/** The `Response` a gateway would send for the handler's result. */
export function httpApiResponse(result: LambdaResult): Response {
  const headers = new Headers(result.headers)
  for (const cookie of result.cookies ?? []) headers.append("set-cookie", cookie)
  const body = result.isBase64Encoded ? Buffer.from(result.body, "base64") : result.body
  const bodyless = [204, 205, 304].includes(result.statusCode)
  return new Response(bodyless ? null : body, { status: result.statusCode, headers })
}

/** Sends `request` through the built `handler` as an HTTP API event, as a local invoke. */
export async function invokeLambda(handler: Handler, request: Request): Promise<Response> {
  return httpApiResponse(await handler(await httpApiEvent(request)))
}
