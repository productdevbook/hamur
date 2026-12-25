import type { AppHandler } from "./bun.ts"

/** The answer to a request and `settle()`, which awaits what the app handed to `waitUntil` and flushes the log; a function that freezes once it has answered calls it before it does. */
export function platformCalls(handler: AppHandler, request: Request, address: string | undefined) {
  const later: Promise<unknown>[] = []
  const response = handler.fetch(request, { address, waitUntil: (promise) => void later.push(promise) })
  const settle = async () => {
    for (let settled = 0; settled < later.length; settled = later.length) await Promise.allSettled(later.slice(settled))
    await handler.flush?.()
  }
  return { response, settle }
}

const TEXT_TYPE = /^(?:text\/|application\/(?:json|xml|javascript|ecmascript|x-javascript)\b)|\+(?:json|xml)\b/i

/** Whether the body of an answer goes out as text rather than base64: a text type that is not content-encoded. */
const isText = (headers: Headers): boolean => {
  const type = headers.get("content-type")
  const encoding = headers.get("content-encoding")
  return type !== null && TEXT_TYPE.test(type) && (!encoding || encoding.toLowerCase() === "identity")
}

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(binary)
}

const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })

export function wireBody(headers: Headers, bytes: Uint8Array): { body: string; bodyEncoding: "text" | "base64" } {
  if (!bytes.length) return { body: "", bodyEncoding: "text" }
  if (isText(headers)) {
    try {
      return { body: decoder.decode(bytes), bodyEncoding: "text" }
    } catch {}
  }
  return { body: toBase64(bytes), bodyEncoding: "base64" }
}
