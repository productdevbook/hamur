import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { ensureBlob } from "./ensure.ts"

const file = (size: number, type: string) => new Blob([new Uint8Array(size)], { type })

const failure = (run: () => void) => {
  try {
    run()
    return undefined
  } catch (error) {
    return { status: (error as { status?: number }).status, message: (error as Error).message }
  }
}

test("over maxSize is a 400 with the size in maxSize's unit; at the limit passes", () => {
  expect(failure(() => ensureBlob(file(Math.round(9.2 * 1024 ** 2), "image/png"), { maxSize: "8MB" }))).toEqual({
    status: 400,
    message: "File size 9.2MB is over 8MB",
  })
  expect(failure(() => ensureBlob(file(1536, "image/png"), { maxSize: "1KB" }))).toEqual({
    status: 400,
    message: "File size 1.5KB is over 1KB",
  })
  expect(failure(() => ensureBlob(file(11, "image/png"), { maxSize: 10 }))).toEqual({
    status: 400,
    message: "File size 11B is over 10B",
  })
  expect(failure(() => ensureBlob(file(8 * 1024 ** 2, "image/png"), { maxSize: "8MB" }))).toBeUndefined()
})

test("types take a MIME type or a top-level type; parameters and case are ignored", () => {
  expect(failure(() => ensureBlob(file(1, "text/plain"), { types: ["image"] }))).toEqual({
    status: 400,
    message: "File type text/plain is not allowed (allowed: image)",
  })
  expect(failure(() => ensureBlob(file(1, "Image/PNG"), { types: ["image"] }))).toBeUndefined()
  expect(
    failure(() => ensureBlob(file(1, "text/csv; charset=utf-8"), { types: ["text/csv", "application/pdf"] })),
  ).toBeUndefined()
  expect(failure(() => ensureBlob(file(1, "image/png, text/html"), { types: ["image"] }))).toEqual({
    status: 400,
    message: "File type image/png, text/html is not allowed (allowed: image)",
  })
  expect(failure(() => ensureBlob(file(1, "image/svg+xml"), { types: ["image/png"] }))).toEqual({
    status: 400,
    message: "File type image/svg+xml is not allowed (allowed: image/png)",
  })
  expect(failure(() => ensureBlob(file(1, ""), { types: ["image/png"] }))).toEqual({
    status: 400,
    message: "File type application/octet-stream is not allowed (allowed: image/png)",
  })
})

test("without maxSize or types, or with a wrong size, it is a TypeError", () => {
  expect(() => ensureBlob(file(1, "image/png"), {})).toThrow(
    diagnostic({ code: "HAMUR_E5223", message: "ensureBlob needs maxSize or types" }, {}),
  )
  expect(() => ensureBlob(file(1, "image/png"), { maxSize: "8 mb" as never })).toThrow(
    'ensureBlob maxSize must be a number of bytes or a size such as "8MB" (got "8 mb")',
  )
})
