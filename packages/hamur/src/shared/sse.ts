/** One dispatched event of a `text/event-stream` body (WHATWG HTML §9.2.6). */
export interface ParsedEvent {
  /** The data lines joined with "\n". */
  text: string
  /** "message" when the event named none. */
  event: string
  /** The last event id; "" when none was sent or an empty `id:` reset it. */
  id: string
}

/** The longest line the parser holds, in UTF-16 code units. */
export const MAX_LINE = 1048576

const lineTooLong = () =>
  new TypeError(`An event stream line is longer than ${MAX_LINE} characters (1 MiB), the most $fetch.stream reads`)

/** The SSE line parser: chunks may split a line anywhere, CR LF, LF and CR all end a line, and the id and `retry` carry across connections. */
export class EventStreamParser {
  /** The last event id, sent back as `Last-Event-ID`. */
  lastId = ""
  /** The reconnection time a `retry:` field set, in milliseconds. */
  retry: number | undefined
  #buffer = ""
  /** How much of `#buffer` holds no line end, so the next chunk is scanned from there. */
  #scanned = 0
  #skipLF = false
  #first = true
  #data = ""
  #hasData = false
  #event = ""
  #id = ""

  /** Starts a new connection: a partial line or event is dropped and a leading BOM is skipped again. */
  restart(): void {
    this.#buffer = ""
    this.#scanned = 0
    this.#skipLF = false
    this.#first = true
    this.#data = ""
    this.#hasData = false
    this.#event = ""
    this.#id = this.lastId
  }

  feed(chunk: string): ParsedEvent[] {
    if (!chunk) return []
    if (this.#skipLF && chunk.startsWith("\n")) chunk = chunk.slice(1)
    this.#skipLF = false
    let buffer = this.#buffer + chunk
    if (this.#first && buffer.length > 0) {
      this.#first = false
      if (buffer.charCodeAt(0) === 0xfeff) buffer = buffer.slice(1)
    }
    const events: ParsedEvent[] = []
    let start = 0
    let at = this.#scanned
    for (; at < buffer.length; at++) {
      const code = buffer.charCodeAt(at)
      if (code !== 10 && code !== 13) continue
      if (code === 13 && at + 1 === buffer.length) this.#skipLF = true
      const line = buffer.slice(start, at)
      if (code === 13 && buffer.charCodeAt(at + 1) === 10) at++
      start = at + 1
      if (line.length > MAX_LINE) throw lineTooLong()
      const event = this.#line(line)
      if (event) events.push(event)
    }
    this.#buffer = buffer.slice(start)
    this.#scanned = at - start
    if (this.#buffer.length > MAX_LINE) throw lineTooLong()
    return events
  }

  #line(line: string): ParsedEvent | undefined {
    if (line === "") return this.#dispatch()
    if (line.charCodeAt(0) === 58) return undefined
    const colon = line.indexOf(":")
    const name = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? "" : line.slice(colon + 1)
    if (value.charCodeAt(0) === 32) value = value.slice(1)
    if (name === "data") {
      this.#data = this.#hasData ? `${this.#data}\n${value}` : value
      this.#hasData = true
    } else if (name === "event") this.#event = value
    else if (name === "id") {
      if (!value.includes("\0")) this.#id = value
    } else if (name === "retry") {
      if (/^\d+$/.test(value)) this.retry = Number(value)
    }
    return undefined
  }

  #dispatch(): ParsedEvent | undefined {
    this.lastId = this.#id
    const event = this.#hasData ? { text: this.#data, event: this.#event || "message", id: this.lastId } : undefined
    this.#data = ""
    this.#hasData = false
    this.#event = ""
    return event
  }
}
