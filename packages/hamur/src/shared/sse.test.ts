import { describe, expect, test } from "bun:test"
import { EventStreamParser, MAX_LINE } from "./sse.ts"

const all = (parser: EventStreamParser, ...chunks: string[]) => chunks.flatMap((chunk) => parser.feed(chunk))

describe("EventStreamParser (WHATWG HTML §9.2.6)", () => {
  test("multi-line data joins with LF; a leading space after the colon is dropped once", () => {
    expect(all(new EventStreamParser(), "data: a\ndata:b\ndata:  c\n\n")).toEqual([
      { text: "a\nb\n c", event: "message", id: "" },
    ])
  })

  test("CR LF, CR and LF all end a line, mixed in one stream", () => {
    expect(all(new EventStreamParser(), "data: one\r\n\r\ndata: two\r\rdata: three\n\n")).toEqual([
      { text: "one", event: "message", id: "" },
      { text: "two", event: "message", id: "" },
      { text: "three", event: "message", id: "" },
    ])
  })

  test("a chunk boundary inside a line, inside a field name and between CR and LF", () => {
    const parser = new EventStreamParser()
    expect(all(parser, "da", "ta: hel", "lo\r", "\n", "\r", "\nev", "ent: x\ndata: 2\n", "\n")).toEqual([
      { text: "hello", event: "message", id: "" },
      { text: "2", event: "x", id: "" },
    ])
  })

  test("comment lines and : ping are ignored", () => {
    expect(all(new EventStreamParser(), ": ping\n\n:comment\ndata: x\n: another\n\n")).toEqual([
      { text: "x", event: "message", id: "" },
    ])
  })

  test("a leading BOM is skipped once per connection, and only at the start", () => {
    const parser = new EventStreamParser()
    expect(all(parser, "﻿data: a\n\n")).toEqual([{ text: "a", event: "message", id: "" }])
    expect(all(parser, "data: ﻿b\n\n")).toEqual([{ text: "﻿b", event: "message", id: "" }])
    parser.restart()
    expect(all(parser, "﻿", "data: c\n\n")).toEqual([{ text: "c", event: "message", id: "" }])
  })

  test("the id carries to later events and connections; an empty id resets it; an id with NUL is ignored", () => {
    const parser = new EventStreamParser()
    expect(all(parser, "id: 7\ndata: a\n\ndata: b\n\nid: x\0y\ndata: c\n\n")).toEqual([
      { text: "a", event: "message", id: "7" },
      { text: "b", event: "message", id: "7" },
      { text: "c", event: "message", id: "7" },
    ])
    parser.restart()
    expect(all(parser, "data: d\n\n")).toEqual([{ text: "d", event: "message", id: "7" }])
    expect(all(parser, "id\ndata: e\n\n")).toEqual([{ text: "e", event: "message", id: "" }])
    expect(parser.lastId).toBe("")
  })

  test("an id without data still sets the last id", () => {
    const parser = new EventStreamParser()
    expect(all(parser, "id: 4\n\n")).toEqual([])
    expect(parser.lastId).toBe("4")
  })

  test("retry sets the reconnection time only for ASCII digits", () => {
    const parser = new EventStreamParser()
    all(parser, "retry: 250\n\n")
    expect(parser.retry).toBe(250)
    all(parser, "retry: 1.5\nretry: -1\nretry: x\n\n")
    expect(parser.retry).toBe(250)
  })

  test("an empty data line dispatches an empty event; an event without data dispatches none", () => {
    expect(all(new EventStreamParser(), "event: end\ndata:\n\nevent: none\n\n")).toEqual([
      { text: "", event: "end", id: "" },
    ])
  })

  test("a field without a colon is a field with an empty value; unknown fields are ignored", () => {
    expect(all(new EventStreamParser(), "data\nfoo: bar\n\n")).toEqual([{ text: "", event: "message", id: "" }])
  })

  test("restart drops a partial line and a partial event", () => {
    const parser = new EventStreamParser()
    expect(all(parser, "event: x\ndata: half\ndata: li")).toEqual([])
    parser.restart()
    expect(all(parser, "data: whole\n\n")).toEqual([{ text: "whole", event: "message", id: "" }])
  })

  test("a line split over many chunks is scanned once and still parses", () => {
    const parser = new EventStreamParser()
    const pieces = Array.from({ length: 1000 }, () => "x".repeat(100))
    expect(all(parser, "data: ", ...pieces, "\r", "\n\n")).toEqual([
      { text: "x".repeat(100_000), event: "message", id: "" },
    ])
  })

  test("a line longer than 1 MiB throws a TypeError naming the cap, as a partial line and as a whole one", () => {
    const message = "An event stream line is longer than 1048576 characters (1 MiB), the most $fetch.stream reads"
    const partial = new EventStreamParser()
    partial.feed("data: ")
    expect(() => partial.feed("x".repeat(MAX_LINE))).toThrow(new TypeError(message))
    expect(() => new EventStreamParser().feed(`data: ${"x".repeat(MAX_LINE)}\n\n`)).toThrow(new TypeError(message))
    expect(new EventStreamParser().feed(`${"x".repeat(MAX_LINE)}\n`)).toEqual([])
  })
})

test("a final CR dispatches an event without waiting for another chunk", () => {
  const parser = new EventStreamParser()
  expect(parser.feed("event: end\rdata: done\r\r")).toEqual([{ event: "end", text: "done", id: "" }])
  expect(all(parser, "\ndata: first\r", "", "\ndata: second\r\r")).toEqual([
    { event: "message", text: "first\nsecond", id: "" },
  ])
})
