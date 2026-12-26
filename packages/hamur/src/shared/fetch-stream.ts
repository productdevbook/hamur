import { toHamurError } from "../app/error.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import {
  abortable,
  FetchError,
  hookList,
  sleep,
  type $Fetch,
  type FetchOptions,
  type FetchResult,
  type ServerSentEvent,
} from "./fetch.ts"
import { EventStreamParser } from "./sse.ts"

const overLimit = (error: unknown) => error instanceof DiagnosticError && error.code === "HAMUR_E3076"

const DEFAULT_RECONNECT = 3000
const MIN_FAILED_DELAY = 1000
const MAX_FAILED_DELAY = 30_000
const EVENT_STREAM = "text/event-stream"

async function bodyData(body: ReadableStream<Uint8Array<ArrayBuffer>>): Promise<unknown> {
  const text = await new Response(body).text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function dataOf(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** `$fetch.stream` over a client's `raw`, so its options, interceptors and hooks run for every connection. */
export async function* readStream(
  raw: $Fetch["raw"],
  url: string,
  options: FetchOptions = {},
): AsyncGenerator<ServerSentEvent, void, undefined> {
  const signal = options.signal
  const own = new AbortController()
  const linked = signal ? AbortSignal.any([signal, own.signal]) : own.signal
  const method = (options.method ?? "GET").toUpperCase()
  const parser = new EventStreamParser()
  let reader: ReadableStreamDefaultReader<string> | undefined
  let delivered = false
  let failures = 0
  const reconnect = (failed: boolean) => {
    failures = failed ? failures + 1 : 0
    const asked = parser.retry ?? DEFAULT_RECONNECT
    return sleep(
      failed ? Math.max(asked, Math.min(MIN_FAILED_DELAY * 2 ** (failures - 1), MAX_FAILED_DELAY)) : asked,
      signal,
    )
  }
  try {
    for (let first = true; ; first = false) {
      const headers = new Headers(options.headers)
      headers.set("accept", EVENT_STREAM)
      let opened: FetchResult<ReadableStream<Uint8Array<ArrayBuffer>> | undefined>
      try {
        opened = await abortable(
          raw<ReadableStream<Uint8Array<ArrayBuffer>> | undefined>(url, {
            ...options,
            headers,
            onRequest: [
              ...hookList(options.onRequest),
              ({ options: { headers } }) => {
                if (first) parser.lastId = headers.get("last-event-id") ?? ""
                else if (parser.lastId) headers.set("last-event-id", parser.lastId)
                else headers.delete("last-event-id")
              },
            ],
            signal: linked,
            responseType: "stream",
            ignoreResponseError: false,
          }),
          signal,
        )
      } catch (error) {
        if (signal?.aborted) throw signal.reason
        if (error instanceof FetchError && error.data instanceof ReadableStream)
          throw new FetchError(error.url, method, error.status, error.statusText, await bodyData(error.data))
        if (error instanceof FetchError || overLimit(error) || !delivered) throw error
        await reconnect(true)
        continue
      }
      const { response, data: body } = opened
      if (response.status === 204) return
      const type = response.headers.get("content-type")
      if (type?.split(";")[0]!.trim().toLowerCase() !== EVENT_STREAM) {
        await body?.cancel().catch(() => {})
        throw new TypeError(
          `$fetch.stream expected text/event-stream from ${url}, got ${type ? type.split(";")[0]!.trim() : "no content type"}`,
        )
      }
      if (!body) return
      parser.restart()
      reader = body.pipeThrough(new TextDecoderStream("utf-8", { ignoreBOM: true })).getReader()
      let received = false
      for (;;) {
        let step: Awaited<ReturnType<ReadableStreamDefaultReader<string>["read"]>>
        try {
          step = await abortable(reader.read(), signal)
        } catch (error) {
          if (signal?.aborted) throw signal.reason
          if (overLimit(error) || (!received && !delivered)) throw error
          break
        }
        if (step.done) break
        received = delivered = true
        for (const parsed of parser.feed(step.value)) {
          if (parsed.event === "end") return
          if (parsed.event === "error") throw toHamurError(dataOf(parsed.text))
          yield { data: dataOf(parsed.text), text: parsed.text, event: parsed.event, id: parsed.id || undefined }
        }
      }
      await reader.cancel().catch(() => {})
      reader = undefined
      await reconnect(!received)
    }
  } finally {
    own.abort()
    await reader?.cancel().catch(() => {})
  }
}
