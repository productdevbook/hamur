import { expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { workerBridge } from "../build/server.ts"
import { fromNodeHandler } from "./node-handler.ts"

test("fromNodeHandler refuses what is not a function with its code", () => {
  expect(() => fromNodeHandler(1 as never)).toThrow(
    diagnostic("HAMUR_E2439", "fromNodeHandler needs a function (req, res, next) (got number)"),
  )
})

test("a worker bundle refuses the handler without importing node:http", async () => {
  const built = await Bun.build({
    entrypoints: [import.meta.dir + "/node-handler.ts"],
    target: "browser",
    plugins: [workerBridge],
  })
  const url = URL.createObjectURL(built.outputs[0]!)
  try {
    const worker = await import(url)
    await expect(worker.fromNodeHandler(() => {})({})).rejects.toThrow(
      diagnostic(
        "HAMUR_E2440",
        "fromNodeHandler runs on the bun and node presets only: this server entry has no node:http",
      ),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
})
