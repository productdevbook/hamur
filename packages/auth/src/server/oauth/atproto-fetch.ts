/// <reference path="../../env.d.ts" />
import { hostFetch } from "#hamur/auth/atproto"
import { DiagnosticError, urlProblem } from "hamur/server/internal"

export { hostProblem, urlProblem } from "hamur/server/internal"

export const FETCH_TIMEOUT = 5_000
export const MAX_BODY = 65_536

/** `message` is the reason, logged and never sent. */
export class AtprotoResolveError extends Error {}

export interface AtprotoAnswer {
  status: number
  ok: boolean
  headers: Headers
  text: string
}

async function readBody(response: Response, url: string): Promise<string> {
  const length = Number(response.headers.get("content-length"))
  if (length > MAX_BODY) {
    await response.body?.cancel().catch(() => {})
    throw new AtprotoResolveError(`${url} answered more than ${MAX_BODY} bytes`)
  }
  if (!response.body) return ""
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY) {
      await reader.cancel().catch(() => {})
      throw new AtprotoResolveError(`${url} answered more than ${MAX_BODY} bytes`)
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  return new TextDecoder().decode(bytes)
}

export async function atprotoFetch(url: string, init: RequestInit = {}): Promise<AtprotoAnswer> {
  const problem = urlProblem(url)
  if (problem !== undefined) throw new AtprotoResolveError(`${url}: ${problem}`)
  const sent: RequestInit = { ...init, redirect: "manual", signal: AbortSignal.timeout(FETCH_TIMEOUT) }
  let response: Response
  let text: string
  try {
    response = hostFetch ? await hostFetch(url, sent) : await fetch(url, sent)
    if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
      await response.body?.cancel().catch(() => {})
      throw new AtprotoResolveError(`${url} answered a redirect`)
    }
    text = await readBody(response, url)
  } catch (error) {
    if (error instanceof AtprotoResolveError) throw error
    throw new AtprotoResolveError(`${url}: ${error instanceof DiagnosticError ? error.text : (error as Error).message}`)
  }
  return { status: response.status, ok: response.ok, headers: response.headers, text }
}
