/** A pooled Node socket can close just as fetch starts using it. Retry only a lost
 * connection before headers, once. A response body is always read outside this call. */
export async function reconnect(
  { method = "GET", body, signal }: Pick<RequestInit, "method" | "body" | "signal">,
  send: (retry: boolean) => Promise<Response>,
): Promise<Response> {
  try {
    return await send(false)
  } catch (error) {
    if (!(error instanceof TypeError) || signal?.aborted) throw error
    const code = (error.cause as { code?: string } | undefined)?.code
    if (code !== "UND_ERR_SOCKET" && code !== "ECONNRESET" && code !== "EPIPE") throw error
    if (method !== "GET" && method !== "HEAD" && method !== "PUT" && method !== "DELETE") throw error
    if (body != null && !ArrayBuffer.isView(body) && !(body instanceof ArrayBuffer) && !(body instanceof Blob))
      throw error
    return send(true)
  }
}

export function fetchStorage(url: string | URL, init: RequestInit): Promise<Response> {
  return reconnect(init, () => fetch(url, init))
}
