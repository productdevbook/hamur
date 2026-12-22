const REFUSED = /^(?:CONNECT|TRACE|TRACK)$/i

/** Whether the Fetch standard forbids `method` in a `Request`, compared without case (Fetch §2.2.1). */
export function isRefusedMethod(method: string): boolean {
  return REFUSED.test(method)
}

/** The answer to a request with a refused method, given before anything of the app runs. */
export function notImplemented(): Response {
  return new Response("Not Implemented", {
    status: 501,
    headers: { "content-type": "text/plain; charset=utf-8" },
  })
}
