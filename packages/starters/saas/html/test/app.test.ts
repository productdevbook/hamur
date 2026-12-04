import { fetch, setup } from "hamur/test"
import { expect, test } from "bun:test"

process.env.HAMUR_KEY ||= Buffer.from(new Uint8Array(32).fill(1)).toString("base64url")
setup()

test("the home page answers and the dashboard needs a session", async () => {
  expect((await fetch("/")).status).toBe(200)
  expect((await fetch("/dashboard", { headers: { accept: "text/html" }, redirect: "manual" })).status).toBe(302)
})
