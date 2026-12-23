import { fakePolar } from "@hamur/polar/test"
import { fetch, setup } from "hamur/test"
import { beforeEach, expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/.." })
beforeEach(() => fakePolar.reset())

async function logIn(email: string) {
  const answer = await fetch("/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "analytical-engine" }),
    redirect: "manual",
  })
  return answer.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

test("the reports open for a subscriber, until the subscription ends", async () => {
  const cookie = await logIn("ada@buyer.test")
  const read = async () => (await fetch("/api/reports", { headers: { cookie } })).status

  expect(await read()).toBe(403)
  await fakePolar.pay("ada", "pro-monthly")
  expect(await read()).toBe(200)

  await fakePolar.cancel("ada")
  expect(await read()).toBe(200)
  await fakePolar.renew("ada")
  expect(await read()).toBe(403)
})
