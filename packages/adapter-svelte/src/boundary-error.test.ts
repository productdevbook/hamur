import { describe, expect, test } from "bun:test"
import { createError, isHamurError } from "hamur/app"
import { isFailure, markFailure, reviveError, serializeError } from "./boundary-error.ts"

const overTheWire = (error: unknown) => JSON.parse(JSON.stringify(serializeError(error)))

describe("boundary error over the server HTML", () => {
  test("an Error comes back as an Error with its name and message", () => {
    const revived = reviveError(overTheWire(new TypeError("kaboom")))
    expect(revived).toBeInstanceOf(Error)
    expect(revived).toMatchObject({ name: "TypeError", message: "kaboom" })
  })

  test("a HamurError comes back as a HamurError with its status and message", () => {
    const revived = reviveError(overTheWire(createError({ status: 418, message: "Teapot" })))
    expect(isHamurError(revived)).toBe(true)
    expect(revived).toMatchObject({ status: 418, message: "Teapot" })
  })

  test("a value that is not an Error is left alone", () => {
    expect(reviveError(overTheWire("text"))).toBe("text")
    expect(reviveError(overTheWire({ name: "x", message: "y" }))).toEqual({ name: "x", message: "y" })
    expect(reviveError(undefined)).toBeUndefined()
  })

  test("a HamurError keeps its statusText, data and fatal flag", () => {
    const revived = reviveError(
      overTheWire(
        createError({ status: 503, statusText: "Down", message: "Maintenance", data: { eta: 5 }, fatal: true }),
      ),
    )
    expect(revived).toMatchObject({
      status: 503,
      statusText: "Down",
      message: "Maintenance",
      data: { eta: 5 },
      fatal: true,
    })
  })

  test("an error marked as a boundary's own failure stays marked over the wire, also wrapped by the mask", () => {
    const own = markFailure(new Error("boundary broke"))
    expect(isFailure(reviveError(overTheWire(own)))).toBe(true)
    expect(isFailure(reviveError(overTheWire(createError({ status: 500, cause: own }))))).toBe(true)
    expect(isFailure(reviveError(overTheWire(new Error("other"))))).toBe(false)
  })
})
