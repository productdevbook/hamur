import { fetch, setup } from "hamur/test"
import { expect, test } from "bun:test"

setup()

test("the home page answers", async () => {
  expect((await fetch("/")).status).toBe(200)
})
