import { fetch, setup } from "hamur/test"
import { expect, test } from "bun:test"

process.env.HAMUR_KEY ||= Buffer.from(new Uint8Array(32).fill(1)).toString("base64url")
setup()

test("the sixth wrong password for one address is refused before the hash", async () => {
  const guess = () =>
    fetch("/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: " Guess@Example.com ", password: "wrong" }),
    })
  const statuses: number[] = []
  for (let i = 0; i < 6; i++) statuses.push((await guess()).status)
  expect(statuses).toEqual([401, 401, 401, 401, 401, 429])
})

test("the home page answers and the dashboard needs a session", async () => {
  expect((await fetch("/")).status).toBe(200)
  expect((await fetch("/dashboard", { headers: { accept: "text/html" }, redirect: "manual" })).status).toBe(302)
})
