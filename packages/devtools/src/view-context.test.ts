import { expect, test } from "bun:test"
import type { DevtoolsAppContext } from "hamur/app"
import { startView } from "./view-context.ts"

function fakeContext() {
  const live = new Set<string>()
  const badges: Array<string | undefined> = []
  const ctx: DevtoolsAppContext = {
    rpc: async () => undefined as never,
    on(event) {
      live.add(event)
      return () => void live.delete(event)
    },
    page: undefined,
    setBadge: (text) => void badges.push(text),
  }
  return { ctx, live, badges }
}

const canvas = {} as HTMLElement

test("an init that throws after ctx.on leaves no listener behind", async () => {
  const { ctx, live } = fakeContext()
  const failing = async () => ({
    default: {
      init(_canvas: HTMLElement, view: DevtoolsAppContext) {
        view.on("test:a", () => {})
        throw new Error("boom")
      },
    },
  })
  await expect(startView(failing, canvas, ctx)).rejects.toThrow("boom")
  expect([...live]).toEqual([])
})

test("a load that fails rejects with its error", async () => {
  const { ctx, live } = fakeContext()
  await expect(startView(() => Promise.reject(new Error("no chunk")), canvas, ctx)).rejects.toThrow("no chunk")
  expect([...live]).toEqual([])
})

test("teardown stops the listeners, runs the view's teardown once, and later on and setBadge do nothing", async () => {
  const { ctx, live, badges } = fakeContext()
  let view: DevtoolsAppContext | undefined
  let torn = 0
  const stop = await startView(
    async () => ({
      default: {
        init(_canvas: HTMLElement, given: DevtoolsAppContext) {
          view = given
          given.on("test:a", () => {})
          given.setBadge("1")
          return () => void torn++
        },
      },
    }),
    canvas,
    ctx,
  )
  expect([...live]).toEqual(["test:a"])
  stop()
  stop()
  expect(torn).toBe(1)
  expect([...live]).toEqual([])
  view!.on("test:b", () => {})
  view!.setBadge("2")
  expect([...live]).toEqual([])
  expect(badges).toEqual(["1"])
})
