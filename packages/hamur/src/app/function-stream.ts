import { parse } from "../shared/serialize.ts"
import { EventStreamParser } from "../shared/sse.ts"
import { createError, toHamurError } from "./error.ts"

/** A stream answer's body that ended without `event: end`: a dropped connection to a live query. */
export const cutStreams = new WeakSet<object>()

/** The events of an `x-hamur-fn: stream` answer; leaving the loop cancels the body, and so the request. */
export async function* events(
  response: Response,
  signal: AbortSignal | undefined,
): AsyncGenerator<unknown, void, undefined> {
  const reader = response.body!.pipeThrough(new TextDecoderStream("utf-8", { ignoreBOM: true })).getReader()
  const parser = new EventStreamParser()
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) {
        signal?.throwIfAborted()
        const cut = createError({ status: 500, message: "The server function stream ended without its end event" })
        cutStreams.add(cut)
        throw cut
      }
      for (const { event, text } of parser.feed(value)) {
        if (event === "end") return
        if (event === "error") throw toHamurError(parse(text))
        yield parse(text)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}
