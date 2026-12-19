import { fetch, setup } from "hamur/test"
import { expect, test } from "bun:test"

process.env.HAMUR_KEY ||= Buffer.from(new Uint8Array(32).fill(1)).toString("base64url")
// hamur dev applies the migrations
setup({ dev: true })

test("the home page answers and the admin needs a session", async () => {
  expect((await fetch("/")).status).toBe(200)
  expect((await fetch("/admin", { redirect: "manual" })).status).toBe(302)
})
