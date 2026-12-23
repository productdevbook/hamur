import { reconnect } from "./fetch.ts"
import { signS3Request, type S3Credentials, type S3Request } from "./sigv4.ts"

const SILENCE_MS = 30_000
const NEVER_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"])

/** Keep a known length on Workers too, where fetch ignores a Content-Length set on an ordinary stream. */
function upload(request: Request, length: number, sent: () => void): ReadableStream<Uint8Array> {
  const reader = request.body!.getReader()
  const body = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        const part = await reader.read()
        if (part.done) {
          controller.close()
          sent()
        } else controller.enqueue(part.value)
      },
      cancel: (reason) => reader.cancel(reason),
    },
    { highWaterMark: 0 },
  )
  const { FixedLengthStream } = globalThis as {
    FixedLengthStream?: new (length: number) => TransformStream<Uint8Array, Uint8Array>
  }
  return FixedLengthStream ? body.pipeThrough(new FixedLengthStream(length)) : body
}

/** Use socket progress on Bun for buffered PUTs. Otherwise start the clock when fetch drains the upload.
 * On download, time only reads waiting for data: a slow downstream reader sets its own pace. */
export async function fetchS3(credentials: S3Credentials, input: S3Request, silence = SILENCE_MS): Promise<Response> {
  const signed = await signS3Request(credentials, input)
  const { method } = signed
  const uncertain =
    method === "PUT" || method === "POST"
      ? " The server did not confirm the write. The object may have been stored."
      : method === "DELETE"
        ? " The server did not confirm the deletion. The object may have been deleted."
        : ""
  const abort = new AbortController()
  // Bun can replay a buffered PUT on a stale pooled connection only if it still has the bytes.
  // Its socket timer resets on both writes and reads, so no upload wrapper is needed.
  const bufferedPut = typeof Bun !== "undefined" && method === "PUT" && !(input.body instanceof ReadableStream)
  const timeout = () =>
    new DOMException(`S3 ${method} timed out after ${silence / 1000} s of silence.${uncertain}`, "TimeoutError")
  function failure(error: unknown): unknown {
    if (abort.signal.aborted) return abort.signal.reason
    if (bufferedPut && error instanceof DOMException && error.name === "TimeoutError") return timeout()
    if (!uncertain) return error
    const cause = error as { code?: string; cause?: { code?: string } } | undefined
    const code = cause?.code ?? cause?.cause?.code
    if (code && NEVER_SENT.has(code)) return error
    return Object.assign(new Error(`S3 ${method} failed.${uncertain}`, { cause: error }), { code })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const wait = () => {
    timer = setTimeout(() => abort.abort(timeout()), silence)
  }
  const bytes = input.body
  const length =
    typeof bytes === "string"
      ? new TextEncoder().encode(bytes).byteLength
      : bytes instanceof Blob
        ? bytes.size
        : ArrayBuffer.isView(bytes) || bytes instanceof ArrayBuffer
          ? bytes.byteLength
          : Number(signed.headers.get("content-length"))
  async function send(retry: boolean) {
    // The first upload reader has consumed the request. Reuse the signature, with a fresh body.
    const request = retry ? new Request(signed.url, { method, headers: signed.headers, body: bytes }) : signed
    let answered = false
    try {
      const init: RequestInit & { duplex?: "half"; timeout?: number } = { signal: abort.signal }
      if (bufferedPut) init.timeout = silence
      else if (request.body && length > 0) {
        request.headers.set("content-length", String(length))
        init.body = upload(request, length, () => {
          if (!answered) wait()
        })
        init.duplex = "half"
      } else wait()
      return await fetch(request, init)
    } finally {
      answered = true
      clearTimeout(timer)
    }
  }
  let response: Response
  try {
    response = await reconnect({ method, body: input.body, signal: abort.signal }, send)
  } catch (error) {
    throw failure(error)
  }
  if (!response.body) return response
  const reader = response.body.getReader()
  return new Response(
    new ReadableStream<Uint8Array>(
      {
        async pull(controller) {
          wait()
          try {
            let part = await reader.read()
            while (!part.done && !part.value.byteLength) part = await reader.read()
            abort.signal.throwIfAborted()
            if (part.done) controller.close()
            else controller.enqueue(part.value)
          } catch (error) {
            controller.error(failure(error))
          } finally {
            clearTimeout(timer)
          }
        },
        cancel: (reason) => reader.cancel(reason),
      },
      { highWaterMark: 0 },
    ),
    response,
  )
}
