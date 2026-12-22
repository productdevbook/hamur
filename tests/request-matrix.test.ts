import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { compressing, compressionSteps } from "../packages/hamur/src/presets/encode.ts"
import { HALVES } from "../packages/hamur/src/runtime/handler/answer-steps.ts"
import {
  answersOf,
  checkRecord,
  type Answer,
  differences,
  readRecord,
  RECORDS,
  writeRecord,
} from "./utils/request-matrix.ts"
import { APPS, PUBLIC_FILES } from "./utils/request-matrix-apps.ts"

const saved = process.env.HAMUR_KEY
beforeAll(() => {
  process.env.HAMUR_KEY = Buffer.alloc(32, 7).toString("base64url")
})
afterAll(() => {
  if (saved === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = saved
})

/** Each answer without the order of its calls. */
const sentOnly = (answers: Map<string, string[]>) =>
  new Map([...answers].map(([name, lines]) => [name, lines.filter((line) => !/^(calls|after): /.test(line))]))
const linesOf = (answers: Map<string, Answer>) => new Map([...answers].map(([name, { lines }]) => [name, lines]))
const answersIn = (answers: Map<string, string[]>) => new Map([...answers].map(([name, lines]) => [name, { lines }]))

describe("the answers of each app are the recorded ones", () => {
  for (const app of APPS)
    test(app.name, async () => checkRecord(`request-matrix/${app.name}`, await answersOf(app)), 60_000)
})

test("the requests of the matrix share few answer halves", () => {
  const sizes = Object.entries(HALVES.kept).map(([segment, { size }]) => `${segment} ${size}`)
  console.info(`answer halves of the matrix: ${sizes.join(", ")}`)
  for (const { size } of Object.values(HALVES.kept)) expect(size).toBeLessThan(200)
})

describe("a step a plan leaves out would have changed no answer", () => {
  for (const app of APPS)
    test(
      app.name,
      async () => checkRecord(`request-matrix/${app.name}`, await answersOf(app, { everything: true })),
      60_000,
    )
})

describe("a file found by the build's table is answered as one found on the disk", () => {
  for (const app of APPS)
    test(
      app.name,
      async () => {
        const record = readRecord(await Bun.file(join(RECORDS, `${app.name}.txt`)).text())
        const answers = await answersOf(app, { listed: app.files ?? PUBLIC_FILES })
        expect(differences(sentOnly(record), answersIn(sentOnly(linesOf(answers))))).toBe("")
      },
      60_000,
    )
})

describe("the steps of a platform leave the answers as they are", () => {
  const COMPRESS = { threshold: 0, encodings: ["gzip" as const] }
  const gzip = { "accept-encoding": "gzip" }

  for (const app of APPS) {
    test(`${app.name}, asked for no coding`, async () => {
      const answers = await answersOf(app, { platformSteps: compressionSteps(COMPRESS) })
      await checkRecord(`request-matrix/${app.name}`, answers)
    }, 60_000)

    test(`${app.name}, compressed as by a wrapper of the handler`, async () => {
      const wrapped = await answersOf(app, { headers: gzip, around: (handler) => compressing(handler, COMPRESS) })
      const stepped = await answersOf(app, { headers: gzip, platformSteps: compressionSteps(COMPRESS) })
      expect(differences(sentOnly(linesOf(wrapped)), answersIn(sentOnly(linesOf(stepped))))).toBe("")
    }, 60_000)
  }
})

test("each app has a record of its own, and each record an app", async () => {
  const names = APPS.map(({ name }) => name)
  expect(new Set(names).size).toBe(names.length)
  expect((await readdir(RECORDS)).sort()).toEqual(names.map((name) => `${name}.txt`).sort())
})

test("a record reads back as it was written, and a changed, a missing and a new answer are named", () => {
  const answer = (...lines: string[]) => ({ lines })
  const record = readRecord(
    writeRecord(
      new Map([
        ["GET /a", answer("200", "x-a: 1", "body: a")],
        ["GET /b", answer("404", "body: none")],
        ["GET /c", answer("200", "x-a: 1", "body: a")],
      ]),
    ),
  )
  expect(Object.fromEntries(record)).toEqual({
    "GET /a": ["200", "x-a: 1", "body: a"],
    "GET /b": ["404", "body: none"],
    "GET /c": ["200", "x-a: 1", "body: a"],
  })
  expect(differences(record, new Map([...record].map(([name, lines]) => [name, { lines }])))).toBe("")
  const now = new Map([
    ["GET /a", answer("200", "x-a: 1", "body: a")],
    ["GET /c", answer("500", "x-a: 1", "body: a")],
    ["GET /d", answer("200")],
  ])
  expect(differences(record, now)).toBe(
    [
      "3 of 3 answers are not the recorded ones",
      "GET /b\n  is recorded and no longer asked",
      "GET /c\n  - 200\n  + 500",
      "GET /d\n  is asked and not recorded",
    ].join("\n\n"),
  )
})

test("an answer whose lines come in another order or once more is not the recorded one", () => {
  const record = new Map([["GET /a", ["200", "call a", "call b"]]])
  const answer = (...lines: string[]) => new Map([["GET /a", { lines }]])
  expect(differences(record, answer("200", "call b", "call a"))).toBe(
    "1 of 1 answers are not the recorded ones\n\nGET /a\n  the same lines in another order, now:\n    200\n    call b\n    call a",
  )
  expect(differences(record, answer("200", "call a", "call b", "call b"))).toBe(
    "1 of 1 answers are not the recorded ones\n\nGET /a\n  + call b",
  )
})
