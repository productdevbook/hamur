import { close, open, read } from "node:fs"

const CHUNK = 64 * 1024

/** A public file or its inclusive range, opened once for the lifetime of the response body. */
export function nodeFile(
  file: string,
  size: number,
  range?: { start: number; end: number },
): ReadableStream<Uint8Array> {
  let position = range?.start ?? 0
  const end = range ? range.end + 1 : Infinity
  let fd: number
  let busy = true
  let cancelled = false

  function finish(controller: ReadableStreamDefaultController<Uint8Array>, error?: Error | null) {
    close(fd, (failure) => {
      if (cancelled) return
      if (error || failure) controller.error(error ?? failure)
      else controller.close()
    })
  }

  function pull(controller: ReadableStreamDefaultController<Uint8Array>) {
    if (busy) return
    busy = true
    if (position === end) return finish(controller)
    // The stat is a hint for allocation only. An unbounded read continues until EOF even if the file grew.
    const length = Math.min(CHUNK, end - position, position < size ? size - position : CHUNK)
    const buffer = Buffer.allocUnsafeSlow(length)
    read(fd, buffer, 0, length, position, (error, count) => {
      if (cancelled || error || !count) return finish(controller, error)
      position += count
      busy = false
      // A partial read must not expose the unfilled tail through the chunk's ArrayBuffer.
      controller.enqueue(count === length ? new Uint8Array(buffer.buffer) : new Uint8Array(buffer.subarray(0, count)))
    })
  }

  return new ReadableStream(
    {
      start(controller) {
        open(file, "r", (error, handle) => {
          if (error) return controller.error(error)
          fd = handle
          if (cancelled) return finish(controller)
          busy = false
          pull(controller)
        })
      },
      pull,
      cancel() {
        cancelled = true
        // An outstanding open or read closes the descriptor in its callback.
        if (!busy) close(fd, () => {})
      },
    },
    new ByteLengthQueuingStrategy({ highWaterMark: CHUNK }),
  )
}
