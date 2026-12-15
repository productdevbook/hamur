import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { chooseDriver } from "./choose.ts"

const r2 = { driver: "cloudflare-r2", binding: "BLOB", base: "" } as const
const fs = { driver: "fs", base: ".data/blob" } as const

test("the prerender takes blob.dev; on cloudflare without it the error names blob.dev", () => {
  expect(chooseDriver(false, r2, r2)).toEqual(r2)
  expect(chooseDriver(true, r2, fs)).toEqual(fs)
  expect(() => chooseDriver(true, r2, r2)).toThrow(
    diagnostic(
      {
        code: "HAMUR_E5213",
        message:
          '@hamur/blob: the "cloudflare-r2" driver cannot run in the prerender (it runs on: cloudflare); set blob.dev',
      },
      {},
    ),
  )
  expect(() => chooseDriver(false, null, null)).toThrow(
    diagnostic({ code: "HAMUR_E5212", message: "@hamur/blob has no driver for this preset; set blob.driver" }, {}),
  )
})
