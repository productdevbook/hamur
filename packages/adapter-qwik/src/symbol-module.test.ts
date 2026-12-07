import { expect, test } from "bun:test"
import { symbolModule } from "./segments.ts"

const load = (symbol: string) =>
  import(`data:text/javascript;base64,${Buffer.from(symbolModule(symbol)).toString("base64")}`)

test("a symbol module imported before the registry exists waits for it", async () => {
  const global = globalThis as { __hamurQwik?: { get(symbol: string): Promise<unknown> } }
  delete global.__hamurQwik
  const loaded = load("s_early")
  await Bun.sleep(30)
  global.__hamurQwik = { get: async (symbol) => `value of ${symbol}` }
  try {
    expect((await loaded).s_early).toBe("value of s_early")
  } finally {
    delete global.__hamurQwik
  }
})
