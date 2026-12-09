import { afterEach, expect, test } from "bun:test"
import { onDevEvent, sendDevEvent } from "./dev-channel.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const holder = globalThis as { __hamurDevChannel?: unknown }
afterEach(() => void delete holder.__hamurDevChannel)

function install(): { listeners: Map<string, Set<(data: unknown) => void>>; sent: string[] } {
  const channel = {
    listeners: new Map<string, Set<(data: unknown) => void>>(),
    sent: [] as string[],
    send(text: string) {
      this.sent.push(text)
    },
  }
  holder.__hamurDevChannel = channel
  return channel
}

test("onDevEvent registers a listener that the returned function removes", () => {
  const channel = install()
  const seen: unknown[] = []
  const off = onDevEvent("notes:update", (data) => seen.push(data))
  for (const listener of channel.listeners.get("notes:update")!) listener({ file: "a" })
  off()
  expect(channel.listeners.get("notes:update")!.size).toBe(0)
  expect(seen).toEqual([{ file: "a" }])
})

test("sendDevEvent sends one custom message", () => {
  const channel = install()
  sendDevEvent("notes:ping", { n: 1 })
  expect(channel.sent).toEqual(['{"type":"custom","event":"notes:ping","data":{"n":1}}'])
})

test("both functions do nothing without a dev channel", () => {
  expect(() => onDevEvent("notes:update", () => {})()).not.toThrow()
  expect(() => sendDevEvent("notes:update", 1)).not.toThrow()
})

test("a bad name or data throws a TypeError", () => {
  install()
  expect(() => sendDevEvent("update", 1)).toThrow(
    diagnostic("HAMUR_E3022", 'dev event "update" must be named "<module>:<event>"'),
  )
  expect(() => onDevEvent("hamur:reload", () => {})).toThrow(
    diagnostic("HAMUR_E3022", 'dev event "hamur:reload" is reserved'),
  )
  expect(() => sendDevEvent("notes:update", 1n)).toThrow(expect.objectContaining({ code: "HAMUR_E3022" }))
  expect(() => sendDevEvent("notes:update", 1n)).toThrow('sendDevEvent("notes:update"): data is not JSON (')
})
