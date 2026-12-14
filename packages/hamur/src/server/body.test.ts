import { diagnostic } from "../shared/diagnostic-link.ts"
import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createError } from "../app/error.ts"
import { createLogger, type LogRecord } from "../log/index.ts"
import {
  assertBodySize,
  isIncompleteBody,
  readBody,
  readBodyBytes,
  readBodyStream,
  readFormData,
  readValidatedBody,
  readValidatedForm,
} from "./body.ts"
import { createEvent } from "./event.ts"
import { readMultipart } from "./multipart.ts"
import { getValidatedQuery } from "./utils.ts"
import { trackDirectory } from "../../../../tests/utils/processes.ts"

const SECRET = "connect ECONNREFUSED postgres://app:s3cret@10.0.0.5:5432"

function setup() {
  const records: LogRecord[] = []
  const logger = createLogger({ level: "trace", sink: { write: (record) => void records.push(record) } })
  const make = (init: RequestInit = {}, url = "http://localhost/x?a=1") =>
    createEvent(new Request(url, init), { telemetry: { logger, requestIdHeader: "x-request-id" } })
  const body = () => make({ method: "POST", body: '{"a":1}', headers: { "content-type": "application/json" } })
  return { records, query: () => make(), body }
}

const cases = [
  [
    "readValidatedBody",
    (s: ReturnType<typeof setup>, validate: unknown) => readValidatedBody(s.body(), validate as never),
  ],
  [
    "getValidatedQuery",
    (s: ReturnType<typeof setup>, validate: unknown) => getValidatedQuery(s.query(), validate as never),
  ],
] as const

describe.each(cases)("%s in production", (_name, run) => {
  test("an Error from the validator answers 400 Validation failed and is logged at warn with err", async () => {
    const s = setup()
    const original = new Error(SECRET)
    const error = await run(s, () => {
      throw original
    }).catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 400, message: "Validation failed" })
    expect(JSON.stringify(error)).not.toContain("s3cret")
    const logged = s.records.find((r) => r.level === "warn")
    expect(logged?.err).toBe(original)
  })

  test("a non-Error thrown value is masked too", async () => {
    const s = setup()
    await expect(
      run(s, () => {
        throw SECRET
      }),
    ).rejects.toMatchObject({ status: 400, message: "Validation failed" })
  })

  test("a TypeError and a RangeError keep their message", async () => {
    const s = setup()
    await expect(
      run(s, () => {
        throw new TypeError("age must be a number")
      }),
    ).rejects.toMatchObject({ status: 400, message: "age must be a number" })
    await expect(
      run(s, () => {
        throw new RangeError("age is out of range")
      }),
    ).rejects.toMatchObject({ status: 400, message: "age is out of range" })
  })

  test("a HamurError answers as it is", async () => {
    const s = setup()
    await expect(
      run(s, () => {
        throw createError({ status: 422, message: "x" })
      }),
    ).rejects.toMatchObject({ status: 422, message: "x" })
  })

  test("Standard Schema issues are unchanged", async () => {
    const s = setup()
    const schema = {
      "~standard": { version: 1, vendor: "test", validate: () => ({ issues: [{ message: "bad", path: ["a"] }] }) },
    }
    await expect(run(s, schema)).rejects.toMatchObject({
      status: 400,
      message: "Validation failed",
      data: { issues: [{ message: "bad", path: ["a"] }] },
    })
  })

  test("a Standard Schema that throws is masked", async () => {
    const s = setup()
    const schema = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: () => {
          throw new Error(SECRET)
        },
      },
    }
    await expect(run(s, schema)).rejects.toMatchObject({ status: 400, message: "Validation failed" })
  })
})

test("in dev the thrown message is kept", async () => {
  const dir = trackDirectory(join(tmpdir(), `hamur-body-${crypto.randomUUID()}`))
  const entry = join(dir, "entry.ts")
  await Bun.write(
    entry,
    [
      `import { readValidatedBody } from ${JSON.stringify(join(import.meta.dir, "body.ts"))};`,
      `import { createEvent } from ${JSON.stringify(join(import.meta.dir, "event.ts"))};`,
      `const event = createEvent(new Request("http://localhost/x", { method: "POST", body: "{}", headers: { "content-type": "application/json" } }));`,
      `const error = await readValidatedBody(event, () => { throw new Error(${JSON.stringify(SECRET)}); }).catch((e) => e);`,
      `console.log(JSON.stringify({ status: error.status, message: error.message }));`,
    ].join("\n"),
  )
  const output = await Bun.build({
    entrypoints: [entry],
    outdir: join(dir, "out"),
    target: "bun",
    define: { "import.meta.dev": "true" },
  })
  expect(output.success).toBe(true)
  const run = Bun.spawnSync([process.execPath, output.outputs[0]!.path])
  expect(JSON.parse(run.stdout.toString())).toEqual({ status: 400, message: SECRET })
})

test("a subclass of TypeError is masked in production", async () => {
  class StructError extends TypeError {}
  const s = setup()
  const error = await readValidatedBody(s.body(), () => {
    throw new StructError('Expected one of "admin", "root", received "s3cret"')
  }).catch((e: unknown) => e)
  expect(error).toMatchObject({ status: 400, message: "Validation failed" })
  expect(s.records.find((r) => r.level === "warn")).toBeDefined()
})

test("readValidatedForm decodes the form like formToObject before the schema; issues answer 400 Validation failed", async () => {
  const logger = createLogger({ level: "silent", sink: { write: () => {} } })
  const form = (body: string) =>
    createEvent(
      new Request("http://localhost/x", {
        method: "POST",
        body,
        headers: { "content-type": "application/x-www-form-urlencoded" },
      }),
      { telemetry: { logger, requestIdHeader: "x-request-id" } },
    )
  const passThrough = {
    "~standard": { version: 1 as const, vendor: "test", validate: (value: unknown) => ({ value }) },
  }
  expect(await readValidatedForm(form("qty=2&b:agree=on&tag=a&tag=b"), passThrough)).toEqual({
    qty: "2",
    agree: true,
    tag: ["a", "b"],
  })
  const refuse = {
    "~standard": {
      version: 1 as const,
      vendor: "test",
      validate: () => ({ issues: [{ message: "Required", path: ["qty"] }] }),
    },
  }
  const error = (await readValidatedForm(form("qty="), refuse).catch((caught: unknown) => caught)) as {
    status: number
    message: string
    data: unknown
  }
  expect([error.status, error.message, error.data]).toEqual([
    400,
    "Validation failed",
    { issues: [{ message: "Required", path: ["qty"] }] },
  ])
})

describe("assertBodySize", () => {
  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    createEvent(new Request("http://localhost/x", { method: "POST", body, headers, duplex: "half" } as RequestInit))
  const streamed = (text: string) =>
    new ReadableStream({
      start: (controller) => (controller.enqueue(new TextEncoder().encode(text)), controller.close()),
    })

  test("a content-length above the limit fails at once with 413", () => {
    const event = post("x".repeat(11), { "content-length": "11" })
    expect(() => assertBodySize(event, 10)).toThrow("Request body is too large")
  })

  test("the limit holds the next read, a chunked body included, in place of server.maxBodySize", async () => {
    const event = post(streamed("x".repeat(11)), { "content-type": "text/plain" })
    assertBodySize(event, 10)
    expect(await readBody(event).catch((error) => error.status)).toBe(413)
    const raised = post("x".repeat(2_000_000), { "content-type": "text/plain" })
    assertBodySize(raised, 3_000_000)
    expect(((await readBody<string>(raised)) ?? "").length).toBe(2_000_000)
  })

  test("a limit that is not a positive integer throws", () => {
    for (const limit of [0, -1, 1.5, Number.NaN])
      expect(() => assertBodySize(post("x"), limit)).toThrow(
        diagnostic("HAMUR_E2426", `assertBodySize limit must be a positive integer of bytes (got ${limit})`),
      )
  })
})

describe("readBodyStream", () => {
  const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
    createEvent(new Request("http://localhost/x", { method: "POST", body, headers, duplex: "half" } as RequestInit))
  const encoder = new TextEncoder()
  const chunks = (...texts: string[]) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const text of texts) controller.enqueue(encoder.encode(text))
        controller.close()
      },
    })
  const text = async (stream: ReadableStream<Uint8Array>) => new Response(stream).text()
  const fails = async (read: () => unknown) => {
    try {
      await read()
    } catch (error) {
      return error
    }
    return undefined
  }
  const MULTIPART = { "content-type": "multipart/form-data; boundary=b" }
  const multipart = '--b\r\nContent-Disposition: form-data; name="a"\r\n\r\n1\r\n--b--\r\n'

  test("gives the body as it arrives and an empty stream for a request without one", async () => {
    expect(await text(readBodyStream(post(chunks("ab", "cd"))))).toBe("abcd")
    expect(await text(readBodyStream(createEvent(new Request("http://localhost/x"))))).toBe("")
  })

  test("a chunked body errors with 413 once more than the limit has streamed, and cancels the request body", async () => {
    let cancelled = false
    const source = new ReadableStream<Uint8Array>({
      pull: (controller) => controller.enqueue(encoder.encode("xxxx")),
      cancel: () => void (cancelled = true),
    })
    const reader = readBodyStream(post(source), { maxBodySize: 10 }).getReader()
    const seen: number[] = []
    let error: unknown
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        seen.push(value.byteLength)
      }
    } catch (cause) {
      error = cause
    }
    expect(error).toMatchObject({ status: 413, message: "Request body is too large" })
    expect(seen).toEqual([4, 4])
    expect(cancelled).toBe(true)
  })

  test("a content-length above the limit errors before the first read; the default limit is server.maxBodySize", async () => {
    const declared = readBodyStream(post("x".repeat(11), { "content-length": "11" }), { maxBodySize: 10 })
    expect(await fails(() => declared.getReader().read())).toMatchObject({ status: 413 })
    const event = createEvent(new Request("http://localhost/x", { method: "POST", body: "x".repeat(2_000_000) }))
    expect(await fails(() => text(readBodyStream(event)))).toMatchObject({ status: 413 })
  })

  test("a client that leaves mid-upload errors it with the incomplete-body 400", async () => {
    const dropped = new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(encoder.encode("abc")),
      pull() {
        throw new Error("aborted")
      },
    })
    const error = await fails(() => text(readBodyStream(post(dropped))))
    expect(error).toMatchObject({ status: 400, message: "Request body was not completed" })
    expect(isIncompleteBody(error)).toBe(true)
  })

  test("cancelling the returned stream cancels the request body", async () => {
    let cancelled: unknown
    const source = new ReadableStream<Uint8Array>({
      pull: (controller) => controller.enqueue(encoder.encode("x")),
      cancel: (reason) => void (cancelled = reason),
    })
    const stream = readBodyStream(post(source))
    const reader = stream.getReader()
    await reader.read()
    await reader.cancel("done")
    expect(cancelled).toBe("done")
  })

  test("a second read throws TypeError: the request body was already read, whichever reader came first", async () => {
    const readers: [string, (event: ReturnType<typeof post>) => unknown][] = [
      ["readBodyStream", (event) => readBodyStream(event)],
      ["readBody", (event) => readBody(event)],
      ["readBodyBytes", (event) => readBodyBytes(event)],
      ["readFormData", (event) => readFormData(event)],
      ["readMultipart", (event) => readMultipart(event)],
    ]
    const rejected: string[] = []
    for (const [first, take] of readers) {
      for (const [second, again] of readers) {
        const eligible =
          first === "readBodyStream" ||
          second === "readBodyStream" ||
          (first === "readMultipart" && second !== "readMultipart")
        if (!eligible) continue
        const event = post(multipart, MULTIPART)
        await fails(() => take(event))
        const error = await fails(() => again(event))
        if (error instanceof TypeError && error.message === "the request body was already read")
          rejected.push(`${first} then ${second}`)
      }
    }
    expect(rejected).toEqual([
      "readBodyStream then readBodyStream",
      "readBodyStream then readBody",
      "readBodyStream then readBodyBytes",
      "readBodyStream then readFormData",
      "readBodyStream then readMultipart",
      "readBody then readBodyStream",
      "readBodyBytes then readBodyStream",
      "readFormData then readBodyStream",
      "readMultipart then readBodyStream",
      "readMultipart then readBody",
      "readMultipart then readBodyBytes",
      "readMultipart then readFormData",
    ])
  })

  test("the multipart parser holds the request stream: readBody and readBodyStream after readMultipart throw", async () => {
    const event = post(multipart, MULTIPART)
    expect((await readMultipart(event)).get("a")).toBe("1")
    expect((await fails(() => readBody(event))) as Error).toMatchObject({
      name: "TypeError",
      message: "the request body was already read",
    })
    expect((await fails(() => readBodyStream(event))) as Error).toMatchObject({
      name: "TypeError",
      message: "the request body was already read",
    })
  })
})

test("body.ts and hamur/server export no readRawBody; readBodyBytes is the one name", async () => {
  for (const module of [await import("./body.ts"), await import("./index.ts")])
    expect("readRawBody" in module).toBe(false)
})
