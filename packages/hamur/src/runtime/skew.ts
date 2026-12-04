import { BUILD_HEADER } from "../app/app-update.ts"

/** The body of the 409 a server answers when it cannot serve what a client of another build asked. */
export const SKEW_BODY = '{"reload":true}'

/** Whether `request` sent `x-hamur-build` with another id than the server's `buildId`; an empty value is no header, and `hamur dev` never answers it. */
export function fromOtherBuild(request: Request, buildId: string, dev: boolean): boolean {
  const sent = request.headers.get(BUILD_HEADER)?.trim()
  return !dev && !!sent && sent !== buildId
}

/**
 * The 409 of version skew, `{"reload":true}`, on top of `headers` (the event's, so CORS from middleware survives); `x-hamur-build`
 * is added with every answer of the endpoint. It depends on a request header, so no cache keeps it.
 */
export function skewAnswer(headers: HeadersInit = {}): Response {
  const answer = new Headers(headers)
  answer.set("content-type", "application/json")
  answer.set("cache-control", "no-store")
  return new Response(SKEW_BODY, { status: 409, headers: answer })
}
