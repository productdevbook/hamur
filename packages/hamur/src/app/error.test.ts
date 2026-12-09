import { expect, test } from "bun:test"
import { createAppContext, publicError } from "./app.ts"
import {
  codedError,
  createError,
  forbidden,
  foreignStatus,
  isHamurError,
  notFound,
  type HamurError,
  toHamurError,
  toPageError,
  unauthorized,
} from "./error.ts"
import { createHead } from "./head.ts"
import { createState } from "./state.ts"

test("publicError passes the error through the context's maskError, and returns it unchanged without one", () => {
  const error = new Error("secret")
  const client = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  expect(publicError(client, error)).toBe(error)
  const server = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  server.maskError = () => createError()
  expect(publicError(server, error)).toMatchObject({ status: 500, message: "Internal Server Error" })
})

test("createError defaults to 500 and takes its message from the status", () => {
  const error = createError()
  expect(error).toBeInstanceOf(Error)
  expect(error.status).toBe(500)
  expect(error.message).toBe("Internal Server Error")
  expect(createError({ status: 404 }).message).toBe("Not Found")
})

test("createError keeps status, message, data, fatal and cause", () => {
  const cause = new Error("db")
  const error = createError({ status: 418, message: "short and stout", data: { a: 1 }, fatal: true, cause })
  expect(error).toMatchObject({ status: 418, message: "short and stout", data: { a: 1 }, fatal: true, cause })
  expect(error.toJSON()).toEqual({ status: 418, message: "short and stout", data: { a: 1 } })
})

test("isHamurError recognises HamurErrors only", () => {
  expect(isHamurError(createError({ status: 400 }))).toBe(true)
  expect(isHamurError(new Error("x"))).toBe(false)
  expect(isHamurError({ status: 404 })).toBe(false)
})

test("toHamurError keeps a HamurError and reads status, message and data from other values", () => {
  const error = createError({ status: 404 })
  expect(toHamurError(error)).toBe(error)
  expect(toHamurError(Object.assign(new Error("gone"), { status: 410, data: { id: 1 } })).toJSON()).toEqual({
    status: 410,
    message: "gone",
    data: { id: 1 },
  })
  expect(toHamurError(new Error("x")).status).toBe(500)
  expect(toHamurError({ status: 403, message: "no" }).toJSON()).toEqual({ status: 403, message: "no" })
  expect(toHamurError("plain").toJSON()).toEqual({ status: 500, message: "plain" })
})

test("createError keeps a status from 400 to 599 and turns anything else into 500", () => {
  for (const status of [999, 0, 1062, Number.NaN, "404", 302, 200, 399, 600, 404.5, Infinity, null]) {
    const error = createError({ status: status as number })
    expect(error.status).toBe(500)
    expect(error.message).toBe("Internal Server Error")
  }
  expect(createError({ status: 404 }).status).toBe(404)
  expect(createError({ status: 599 }).status).toBe(599)
  expect(createError({ status: 999, message: "vendor" })).toMatchObject({ status: 500, message: "vendor" })
})

test("foreignStatus reads status, else statusCode, of a non-HamurError when it is 400 to 599", () => {
  expect(foreignStatus({ status: 404 })).toBe(404)
  expect(foreignStatus({ statusCode: 409 })).toBe(409)
  expect(foreignStatus({ status: 502, statusCode: 409 })).toBe(502)
  expect(foreignStatus({ status: 200, statusCode: 409 })).toBeUndefined()
  expect(foreignStatus(Object.assign(new Error("x"), { status: 700 }))).toBeUndefined()
  expect(foreignStatus({ status: "404" })).toBeUndefined()
  expect(foreignStatus(createError({ status: 404 }))).toBeUndefined()
  expect(foreignStatus("404")).toBeUndefined()
  expect(foreignStatus(null)).toBeUndefined()
})

test("createError takes status and statusText only; statusCode and statusMessage fail tsc and are ignored", () => {
  expect(createError({ status: 404 })).toMatchObject({ status: 404, statusText: "Not Found" })
  expect(createError({ status: 999 }).status).toBe(500)
  expect(createError({ statusText: "Custom", message: "Own" })).toMatchObject({ statusText: "Custom", message: "Own" })
  // @ts-expect-error statusCode is removed; write status
  const code = createError({ statusCode: 404 })
  expect(code.status).toBe(500)
  // @ts-expect-error statusMessage is removed; write statusText
  const text = createError({ statusMessage: "Gone fishing" })
  expect(text).toMatchObject({ status: 500, statusText: "Internal Server Error" })
  // @ts-expect-error statusCode is removed; status wins and the key is ignored
  expect(createError({ status: 410, statusCode: 404 }).status).toBe(410)
})

test("toPageError is a 500 for another library's status and keeps the app's own", () => {
  const foreign = Object.assign(new Error("bad key"), { status: 401 })
  expect(toPageError(foreign)).toMatchObject({ status: 500, message: "bad key", cause: foreign })
  expect(toPageError(toHamurError(foreign)).status).toBe(500)
  const fetched = (url: string) => Object.assign(new Error("x"), { name: "FetchError", url, status: 404 })
  expect(["/api/x", "//host/x", "https://host/x"].map((url) => toPageError(fetched(url)).status)).toEqual([
    404, 500, 500,
  ])
  const own = createError({ status: 404 })
  expect(toPageError(own)).toBe(own)
  expect(toPageError(Object.assign(new Error("revived"), { name: "HamurError", status: 403 })).status).toBe(403)
})

test("a thrown { statusCode: 418 } of another library still gives its status", () => {
  expect(foreignStatus({ statusCode: 418 })).toBe(418)
})

test("statusText with CR or LF throws its code", () => {
  expect(() => createError({ statusText: "a\nb" })).toThrow(expect.objectContaining({ code: "HAMUR_E3023" }))
  expect(() => createError({ statusText: "a\rb" })).toThrow(expect.objectContaining({ code: "HAMUR_E3023" }))
})

test("toJSON carries statusText only when it differs from the default", () => {
  expect(createError({ status: 404 }).toJSON()).toEqual({ status: 404, message: "Not Found" })
  expect(createError({ status: 404, statusText: "Gone" }).toJSON()).toEqual({
    status: 404,
    statusText: "Gone",
    message: "Gone",
  })
  expect(toHamurError(createError({ status: 404, statusText: "Gone" }).toJSON()).statusText).toBe("Gone")
})

test("createError types data and HamurError defaults it to unknown", () => {
  const typed = createError<{ field: string }>({ data: { field: "x" } })
  const field: string | undefined = typed.data?.field
  expect(field).toBe("x")
  const plain: HamurError = createError()
  const data: unknown = plain.data
  expect(data).toBeUndefined()
})

async function inSubprocess(dev: boolean): Promise<string[]> {
  const dir = `${(await import("node:os")).tmpdir()}/hamur-error-${crypto.randomUUID()}`
  try {
    const entry = `${dir}/entry.ts`
    await Bun.write(
      entry,
      [
        `import { createError } from ${JSON.stringify(`${import.meta.dir}/error.ts`)};`,
        `createError({ statusCode: 404 } as never);`,
        `createError({ statusCode: 410 } as never);`,
        `createError({ statusMessage: "x" } as never);`,
      ].join("\n"),
    )
    const output = await Bun.build({
      entrypoints: [entry],
      outdir: `${dir}/out`,
      target: "bun",
      define: { "import.meta.deprecations": String(dev) },
    })
    expect(output.success).toBe(true)
    const run = Bun.spawnSync([process.execPath, output.outputs[0]!.path])
    return run.stderr.toString().split("\n").filter(Boolean)
  } finally {
    await (await import("node:fs/promises")).rm(dir, { recursive: true, force: true })
  }
}

test("HAMUR_W3017: a removed option warns once per name and process in dev and never in production", async () => {
  expect(await inSubprocess(true)).toEqual([
    "[hamur] HAMUR_W3017 createError received statusCode; write status; see https://server.hamur.dev/errors/HAMUR_W3017",
    "[hamur] HAMUR_W3017 createError received statusMessage; write statusText; see https://server.hamur.dev/errors/HAMUR_W3017",
  ])
  expect(await inSubprocess(false)).toEqual([])
})

test("notFound, forbidden and unauthorized throw the HamurError of their status, the message given or the status text", () => {
  const thrown = (run: () => never) => {
    try {
      run()
    } catch (error) {
      return error
    }
  }
  for (const [run, status, text] of [
    [notFound, 404, "Not Found"],
    [forbidden, 403, "Forbidden"],
    [unauthorized, 401, "Unauthorized"],
  ] as const) {
    const plain = thrown(() => run())
    expect(isHamurError(plain, status)).toBe(true)
    expect(plain).toMatchObject({ status, statusText: text, message: text, fatal: false })
    expect((plain as HamurError).toJSON()).toEqual({ status, message: text })
    expect(thrown(() => run("No post 7"))).toMatchObject({ status, statusText: text, message: "No post 7" })
  }
})

test("the code after notFound() narrows, as after a throw", () => {
  const slugOf = (post: { slug: string } | undefined): string => {
    if (!post) notFound()
    return post.slug
  }
  expect(slugOf({ slug: "a" })).toBe("a")
  expect(() => slugOf(undefined)).toThrow("Not Found")
})

test("only codedError sets code; toJSON carries it and toHamurError keeps it from a HamurError's JSON or revived error, never from a foreign one", () => {
  const coded = codedError("HAMUR_E3015", { status: 400, message: "blocked" })
  expect([coded.code, coded.message]).toEqual(["HAMUR_E3015", "blocked"])
  expect(coded.toJSON()).toEqual({ status: 400, message: "blocked", code: "HAMUR_E3015" })
  expect(createError({ status: 400, message: "blocked" }).code).toBeUndefined()
  expect("code" in createError({ status: 400, message: "blocked" }).toJSON()).toBe(false)
  expect(toHamurError(coded.toJSON()).code).toBe("HAMUR_E3015")
  const revived = Object.assign(new Error("blocked"), { name: "HamurError", status: 400, code: "HAMUR_E3015" })
  expect(toHamurError(revived).code).toBe("HAMUR_E3015")
  expect(toHamurError(Object.assign(new Error("x"), { code: "HAMUR_E3015" })).code).toBeUndefined()
  expect(toHamurError(Object.assign(new Error("x"), { name: "HamurError", code: "ENOENT" })).code).toBeUndefined()
  expect(toHamurError({ status: 400, message: "x", code: "nope" }).code).toBeUndefined()
})
