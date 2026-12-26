import { parse, stringify } from "../shared/serialize.ts"
import { asyncDataKey } from "./async-data.ts"
import { createError } from "./error.ts"
import { cutStreams } from "./function-stream.ts"
import { sharedLiveQuery, signalledQuery } from "./live-connection.ts"
import { clientChain, handlerOf } from "./server-function-call.ts"
import type { Handler, HandlerInit, StubOptions } from "./server-function.ts"

/** One connection of a live query: the client middleware, then the stream; a body cut short is a dropped connection, not an error. */
async function liveValues(
  id: string,
  input: unknown,
  signal: AbortSignal,
  headers: Headers,
  options: StubOptions,
): Promise<AsyncIterable<unknown>> {
  const answered = await clientChain(id, input, { signal, headers }, options, undefined, {}, undefined)
  if (typeof answered !== "object" || answered === null || !(Symbol.asyncIterator in answered))
    throw createError({ status: 500, message: `${options.label ?? options.url} is live but did not answer a stream` })
  return (async function* () {
    try {
      yield* answered as AsyncIterable<unknown>
    } catch (error) {
      if (typeof error === "object" && error !== null && cutStreams.has(error))
        throw new TypeError("The live stream was cut")
      throw error
    }
  })()
}

/** The client stub module's `__hamurLive`: what an import of a live export becomes in the browser. */
export function serverLiveStub<I = unknown, O = unknown>(id: string, options: StubOptions): Handler<I, O> {
  return handlerOf<I, O>(
    (...args: unknown[]) => {
      const [input, init] = [args[0], args[1] as HandlerInit | undefined]
      // Each connection reads the input the key was made from: the caller's object may have changed since.
      const text = stringify(input, "input")
      const headers = new Headers(init?.headers)
      const key = asyncDataKey({ id }, input)
      const entries = [...headers]
      const query = sharedLiveQuery(entries.length ? JSON.stringify([key, entries]) : key, (signal) =>
        liveValues(id, parse(text), signal, headers, options),
      )
      return init?.signal ? signalledQuery(query, init.signal) : query
    },
    id,
    options,
  )
}
