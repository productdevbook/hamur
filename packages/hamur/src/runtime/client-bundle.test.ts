import { expect, test } from "bun:test"
import { reloadWhenStale } from "./client-bundle.ts"

function stale(): { socket: EventTarget; send(): void } {
  const socket = new EventTarget()
  return { socket, send: () => socket.dispatchEvent(new MessageEvent("message", { data: '{"type":"stale"}' })) }
}

test("a page the server calls stale waits for Bun's update, and reloads only if none came", async () => {
  const late = stale()
  let updated = false
  let reloads = 0
  reloadWhenStale(
    late.socket,
    () => updated,
    () => void reloads++,
    20,
  )
  late.send()
  expect(reloads).toBe(0)
  updated = true
  await Bun.sleep(40)
  expect(reloads).toBe(0)

  const missed = stale()
  let missedReloads = 0
  reloadWhenStale(
    missed.socket,
    () => false,
    () => void missedReloads++,
    20,
  )
  missed.send()
  expect(missedReloads).toBe(0)
  await Bun.sleep(40)
  expect(missedReloads).toBe(1)
})

test("a page that already took an update, and a message that is not stale, never reload", async () => {
  const taken = stale()
  let reloads = 0
  reloadWhenStale(
    taken.socket,
    () => true,
    () => void reloads++,
    0,
  )
  taken.send()
  const other = new EventTarget()
  reloadWhenStale(
    other,
    () => false,
    () => void reloads++,
    0,
  )
  other.dispatchEvent(new MessageEvent("message", { data: '{"type":"reload"}' }))
  await Bun.sleep(10)
  expect(reloads).toBe(0)
})
