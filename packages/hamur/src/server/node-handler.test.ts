import { expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { createEvent } from "./event.ts"
import { fromNodeHandler } from "./node-handler.ts"

test("fromNodeHandler refuses what is not a function with its code", () => {
  expect(() => fromNodeHandler(1 as never)).toThrow(
    diagnostic("HAMUR_E2439", "fromNodeHandler needs a function (req, res, next) (got number)"),
  )
})

test("a server entry that registered no node bridge refuses the handler with its code", async () => {
  const path = "./node-handler.ts?no-bridge"
  const fresh = (await import(path)) as typeof import("./node-handler.ts")
  await expect(fresh.fromNodeHandler(() => {})(createEvent(new Request("http://localhost/x")))).rejects.toThrow(
    diagnostic(
      "HAMUR_E2440",
      "fromNodeHandler runs on the bun and node presets only: this server entry has no node:http",
    ),
  )
})
