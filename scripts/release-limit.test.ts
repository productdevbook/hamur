import { expect, test } from "bun:test"
import { run, within } from "./release.ts"

test("a child that outlives its limit is killed and the error names the step", async () => {
  const started = performance.now()
  await expect(
    run(["sleep", "30"], process.cwd(), true, { step: "declarations of seo (tsconfig/vue.json)", ms: 200 }),
  ).rejects.toThrow("declarations of seo (tsconfig/vue.json) did not finish in 0.2 s and was killed: sleep 30")
  expect(performance.now() - started).toBeLessThan(10_000)
})

test("a child that fills both pipes while it runs is drained and finishes inside its limit", async () => {
  const out = await run(
    ["bun", "-e", 'process.stdout.write("a".repeat(2e6)); process.stderr.write("b".repeat(2e6))'],
    process.cwd(),
    true,
    { step: "flood", ms: 30_000 },
  )
  expect(out.length).toBe(4e6)
})

test("work that never settles fails with its step name instead of waiting", async () => {
  await expect(within(new Promise<never>(() => {}), "Bun.build of @hamur/seo (bun)", 100)).rejects.toThrow(
    "Bun.build of @hamur/seo (bun) did not finish in 0.1 s",
  )
})

test("work that settles inside the limit passes its value through", async () => {
  expect(await within(Promise.resolve(7), "step", 1000)).toBe(7)
})
