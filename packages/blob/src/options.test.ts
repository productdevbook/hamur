import { expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"
import { diagnostic } from "hamur/kit"

test("no blob key leaves the driver to the preset; each driver gets its defaults", () => {
  expect(resolveOptions(undefined)).toEqual({})
  expect(resolveOptions({})).toEqual({})
  expect(resolveOptions({ driver: "fs" })).toEqual({ driver: { driver: "fs", base: ".data/blob" } })
  expect(resolveOptions({ driver: "cloudflare-r2" })).toEqual({
    driver: { driver: "cloudflare-r2", binding: "BLOB", base: "" },
  })
  expect(
    resolveOptions({
      driver: "s3",
      bucket: "b",
      secretAccessKey: { "~env": "S3_SECRET" },
      virtualHostedStyle: true,
      base: "up/",
    }),
  ).toEqual({
    driver: {
      driver: "s3",
      bucket: "b",
      secretAccessKey: { "~env": "S3_SECRET" },
      virtualHostedStyle: true,
      base: "up/",
    },
  })
  expect(resolveOptions({ dev: { driver: "fs", base: "dev" } })).toEqual({ dev: { driver: "fs", base: "dev" } })
})

test("a wrong value is an error naming the key", () => {
  const error = (input: unknown) => {
    try {
      resolveOptions(input)
      return ""
    } catch (caught) {
      return (caught as Error).message
    }
  }
  expect(error({ driver: "r2" })).toBe(
    diagnostic({ code: "HAMUR_E5201", message: 'blob.driver must be "fs", "s3" or "cloudflare-r2" (got "r2")' }, {}),
  )
  expect(error({ driver: "cloudflare-r2", binding: "" })).toBe(
    diagnostic({ code: "HAMUR_E5201", message: 'blob.binding must be a binding name (got "")' }, {}),
  )
  expect(error({ driver: "fs", dir: "x" })).toBe(
    diagnostic({ code: "HAMUR_E5224", message: 'blob has no "dir" on the "fs" driver (it takes: base)' }, {}),
  )
  expect(error({ driver: "fs", base: 1 })).toBe(
    diagnostic({ code: "HAMUR_E5201", message: "blob.base must be a string (got 1)" }, {}),
  )
  expect(error({ driver: "s3", accessKeyId: { env: "X" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5201", message: 'blob.accessKeyId must be a string or env("NAME") (got {{"env":"X"}})' },
      {},
    ),
  )
  expect(error({ driver: "s3", virtualHostedStyle: "yes" })).toBe(
    diagnostic({ code: "HAMUR_E5201", message: 'blob.virtualHostedStyle must be a boolean (got "yes")' }, {}),
  )
  expect(error({ base: "x" })).toBe(
    diagnostic(
      { code: "HAMUR_E5201", message: 'blob.driver must be "fs", "s3" or "cloudflare-r2" (got undefined)' },
      {},
    ),
  )
  expect(error({ driver: "fs", dev: { driver: "s3", dev: { driver: "fs" } } })).toBe(
    diagnostic({ code: "HAMUR_E5226", message: "blob.dev cannot hold a dev of its own" }, {}),
  )
  expect(error({ driver: "fs", dev: { driver: "nope" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5201", message: 'blob.dev.driver must be "fs", "s3" or "cloudflare-r2" (got "nope")' },
      {},
    ),
  )
  expect(error("fs")).toBe(diagnostic({ code: "HAMUR_E5201", message: 'blob must be an object (got "fs")' }, {}))
})
