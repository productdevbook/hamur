import { expect, test } from "bun:test"
import { appServerSide } from "../server/app-side.ts"
import { peekServerSide } from "./server-side.ts"

test("loading the server runtime fills the server side of hamur/app", () => {
  expect(peekServerSide()).toBe(appServerSide)
})

test("on the server a call with an empty slot throws, naming the caller", async () => {
  const fresh: typeof import("./server-side.ts") = await import(`./server-side.ts?empty=${Date.now()}`)
  expect(fresh.peekServerSide()).toBeUndefined()
  expect(() => fresh.serverSide("hamur/app $fetch")).toThrow(
    "hamur/app $fetch ran on the server before the server runtime registered the server side of hamur/app",
  )
})
