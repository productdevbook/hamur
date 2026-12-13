import { expect, test } from "bun:test"

test("a redis mount that asks for Workers sockets where there are none is refused with its code", async () => {
  const driver = JSON.stringify(new URL("./redis.ts", import.meta.url).href)
  const script = `import { redisDriver } from ${driver}
try { await redisDriver({ url: "redis://127.0.0.1:1" }, "cloudflare").getItem("a") } catch (error) { console.log(error.message) }`
  const run = Bun.spawn([process.execPath, "-e", script], { stdout: "pipe", stderr: "pipe" })
  const [out] = await Promise.all([new Response(run.stdout).text(), run.exited])
  expect(out).toContain("HAMUR_E2204 The redis storage driver found no cloudflare:sockets")
})
