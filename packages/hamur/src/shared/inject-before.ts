const encoder = new TextEncoder()

function indexOf(data: Uint8Array, needle: Uint8Array): number {
  const last = data.length - needle.length
  outer: for (let at = 0; at <= last; at++) {
    for (let i = 0; i < needle.length; i++) if (data[at + i] !== needle[i]) continue outer
    return at
  }
  return -1
}

/** The length of the longest end of `data` that is a start of `needle` shorter than all of it. */
function heldLength(data: Uint8Array, needle: Uint8Array): number {
  next: for (let length = Math.min(needle.length - 1, data.length); length > 0; length--) {
    const from = data.length - length
    for (let i = 0; i < length; i++) if (data[from + i] !== needle[i]) continue next
    return length
  }
  return 0
}

/**
 * Writes `html` once, before the first `marker` of the stream, which may be split across chunks; a stream without
 * the marker passes through unchanged.
 */
export function injectBefore(marker: string, html: string): TransformStream<Uint8Array, Uint8Array> {
  const needle = encoder.encode(marker)
  const insert = encoder.encode(html)
  let held: Uint8Array = new Uint8Array(0)
  let found = false
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      if (found) return controller.enqueue(chunk)
      let data = chunk
      if (held.length) {
        data = new Uint8Array(held.length + chunk.length)
        data.set(held)
        data.set(chunk, held.length)
      }
      const at = indexOf(data, needle)
      if (at !== -1) {
        found = true
        held = new Uint8Array(0)
        if (at > 0) controller.enqueue(data.subarray(0, at))
        controller.enqueue(insert.slice())
        controller.enqueue(data.subarray(at))
        return
      }
      const keep = heldLength(data, needle)
      if (data.length > keep) controller.enqueue(data.subarray(0, data.length - keep))
      held = data.slice(data.length - keep)
    },
    flush(controller) {
      if (held.length) controller.enqueue(held)
    },
  })
}
