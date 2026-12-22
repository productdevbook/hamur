import { expect, test } from "bun:test"
import { catching, whenReady } from "./ready.ts"

test("whenReady goes on at once with a value and waits for a promise or any thenable", async () => {
  expect(whenReady(1, (value) => value + 1)).toBe(2)
  const waited = whenReady(Promise.resolve(1), (value) => value + 1)
  expect(waited).toBeInstanceOf(Promise)
  expect(await waited).toBe(2)
  const thenable = { then: (done: (value: number) => void) => done(3) } as PromiseLike<number>
  expect(await whenReady(thenable, (value) => value + 1)).toBe(4)
  await expect(
    whenReady(Promise.reject(new Error("no")), () => expect.unreachable()) as Promise<never>,
  ).rejects.toThrow("no")
})

test("catching gives a synchronous throw and a rejection to the same handler", async () => {
  const caught = (error: unknown) => (error as Error).message
  expect(catching(() => "fine", caught)).toBe("fine")
  expect(
    catching(() => {
      throw new Error("at once")
    }, caught),
  ).toBe("at once")
  expect(await catching(() => Promise.reject(new Error("later")), caught)).toBe("later")
})
