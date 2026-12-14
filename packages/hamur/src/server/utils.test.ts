import { diagnostic } from "../shared/diagnostic-link.ts"
import { describe, expect, test } from "bun:test"
import { stepsOf } from "../../../../tests/utils/steps.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import { isIncompleteBody, readBody, readBodyBytes, readFormData, readValidatedBody } from "./body.ts"
import { deleteCookie, getCookie, setCookie } from "./cookie.ts"
import { parseCookies, serializeCookie } from "../shared/cookie.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { cachedHandler } from "./cache.ts"
import { createEvent, type CreateEventOptions } from "./event.ts"
import { eventHandler, runHandler, toResponse } from "./handler.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, useStorage } from "./storage/index.ts"
import { createEventStream } from "./stream.ts"
import {
  appendHeader,
  getQuery,
  getRequestHeader,
  getRequestHeaders,
  getRequestIP,
  getRequestURL,
  getRouterParam,
  getRouterParams,
  getValidatedQuery,
  sendRedirect,
  setHeader,
  setHeaders,
  setResponseStatus,
  useGlobalCss,
} from "./utils.ts"

const event = (init?: RequestInit, url = "http://localhost/x", options?: CreateEventOptions) =>
  createEvent(new Request(url, init), options)
const post = (body: BodyInit, type?: string, options?: CreateEventOptions) =>
  event({ method: "POST", body, headers: type ? { "content-type": type } : {} }, undefined, options)

describe("query and params", () => {
  test("getQuery keeps repeated keys as arrays", () => {
    expect(getQuery(event(undefined, "http://localhost/x?a=1&b=2&a=3&c=%20d"))).toEqual({
      a: ["1", "3"],
      b: "2",
      c: " d",
    })
  })

  test("getQuery is linear in the repeats of one name", async () => {
    const query = (count: number) => getQuery(event(undefined, `http://localhost/x?${"a&".repeat(count)}`))
    expect(query(20_000)).toEqual({ a: Array(20_000).fill("") })
    const ratio = (await stepsOf(() => query(20_000))) / (await stepsOf(() => query(2_000)))
    expect(ratio).toBeLessThan(11)
  })

  test("getQuery keeps single and empty values and names like Object.prototype members as plain data", () => {
    const query = getQuery(
      event(undefined, "http://localhost/x?a=&b&__proto__=1&constructor=2&constructor=3&toString=4"),
    )
    expect(Object.keys(query)).toEqual(["a", "b", "__proto__", "constructor", "toString"])
    expect(query.a).toBe("")
    expect(query.b).toBe("")
    expect(Object.getOwnPropertyDescriptor(query, "__proto__")?.value).toBe("1")
    expect(query.constructor as unknown).toEqual(["2", "3"])
    expect(query.toString as unknown).toBe("4")
    expect(Object.getPrototypeOf(query)).toBe(Object.prototype)
  })

  test("getRouterParam / getRouterParams return the decoded params", () => {
    const e = createEvent(new Request("http://localhost/"), { params: { id: "a b", path: ["x", "y"] } })
    expect(getRouterParam(e, "id")).toBe("a b")
    expect(getRouterParam(e, "missing")).toBeUndefined()
    expect(getRouterParams(e)).toEqual({ id: "a b", path: ["x", "y"] })
  })

  test("getValidatedQuery passes the query through the validator; a throw is 400 with its message", async () => {
    const e = event(undefined, "http://localhost/x?n=4")
    expect(await getValidatedQuery(e, (q) => Number((q as { n: string }).n))).toBe(4)
    await expect(
      getValidatedQuery(e, () => {
        throw new TypeError("n must be odd")
      }),
    ).rejects.toMatchObject({ status: 400, message: "n must be odd" })
  })
})

describe("readBody", () => {
  test("JSON → value, +json too", async () => {
    expect(await readBody(post('{"a":[1]}', "application/json"))).toEqual({ a: [1] })
    expect(await readBody(post("[1]", "application/problem+json; charset=utf-8"))).toEqual([1])
  })

  test("bad JSON → 400", async () => {
    await expect(readBody(post("{nope", "application/json"))).rejects.toMatchObject({
      status: 400,
      message: "Invalid JSON body",
    })
  })

  test("urlencoded → object with repeated names as arrays", async () => {
    expect(await readBody(post("a=1&b=x+y&a=2", "application/x-www-form-urlencoded"))).toEqual({
      a: ["1", "2"],
      b: "x y",
    })
  })

  test("form keys named like Object.prototype members stay plain data", async () => {
    const body = (await readBody(
      post("constructor=a&__proto__=b&toString=c", "application/x-www-form-urlencoded"),
    )) as Record<string, unknown>
    expect(body.constructor as unknown).toBe("a")
    expect(Object.getOwnPropertyDescriptor(body, "__proto__")?.value).toBe("b")
    expect(body.toString as unknown).toBe("c")
    expect(Object.getPrototypeOf(body)).toBe(Object.prototype)
  })

  test("urlencoded with 80 000 repeats of one name is linear", async () => {
    const urlencoded = async (count: number) => {
      const e = post("a&".repeat(count), "application/x-www-form-urlencoded")
      await readBodyBytes(e)
      return e
    }
    const large = await urlencoded(80_000)
    const small = await urlencoded(8_000)
    const ratio = (await stepsOf(() => readBody(large))) / (await stepsOf(() => readBody(small)))
    expect(ratio).toBeLessThan(11)
    const body = (await readBody(large)) as { a: string[] }
    expect(body.a.length).toBe(80_000)
    expect(body.a.every((value) => value === "")).toBe(true)
  })

  test("multipart with 15 000 parts of one name is linear", async () => {
    const multipart = async (count: number) => {
      const form = new FormData()
      for (let i = 0; i < count; i++) form.append("a", String(i))
      const e = createEvent(new Request("http://localhost/", { method: "POST", body: form }), {
        maxBodySize: 8 * 1024 * 1024,
      })
      await readBodyBytes(e)
      return e
    }
    const large = await multipart(15_000)
    const small = await multipart(1_500)
    const ratio = (await stepsOf(() => readBody(large))) / (await stepsOf(() => readBody(small)))
    expect(ratio).toBeLessThan(11)
    const body = (await readBody(large)) as { a: string[] }
    expect(body.a.length).toBe(15_000)
    expect(body.a[14_999]).toBe("14999")
  })

  test("multipart → object, files as File", async () => {
    const form = new FormData()
    form.append("name", "ada")
    form.append("file", new File(["hello"], "hello.txt", { type: "text/plain" }))
    const request = new Request("http://localhost/", { method: "POST", body: form })
    const body = (await readBody(createEvent(request))) as Record<string, unknown>
    expect(body.name).toBe("ada")
    expect(body.file).toBeInstanceOf(File)
    expect((body.file as File).name).toBe("hello.txt")
    expect(await (body.file as File).text()).toBe("hello")
  })

  test("text and unknown types → string; empty → undefined", async () => {
    expect(await readBody(post("hi", "text/plain"))).toBe("hi")
    expect(await readBody(post("raw"))).toBe("raw")
    expect(await readBody(post("", "application/json"))).toBeUndefined()
    expect(await readBody(event())).toBeUndefined()
  })

  test("413 above the limit: content-length, streamed bodies, per call option and server default", async () => {
    const big = "x".repeat(1048577)
    await expect(readBody(post(big, "text/plain"))).rejects.toMatchObject({ status: 413 })
    await expect(readBody(post("12345", "text/plain"), { maxBodySize: 4 })).rejects.toMatchObject({ status: 413 })
    expect(await readBody(post("1234", "text/plain"), { maxBodySize: 4 })).toBe("1234")
    await expect(readBody(post("12345", "text/plain", { maxBodySize: 4 }))).rejects.toMatchObject({ status: 413 })
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("abc"))
        controller.enqueue(new TextEncoder().encode("def"))
        controller.close()
      },
    })
    const streamed = createEvent(
      new Request("http://localhost/", { method: "POST", body: stream, headers: { "content-type": "text/plain" } }),
    )
    await expect(readBody(streamed, { maxBodySize: 5 })).rejects.toMatchObject({ status: 413 })
    const lying = event({ method: "POST", body: "x", headers: { "content-length": "99999999" } })
    await expect(readBodyBytes(lying)).rejects.toMatchObject({ status: 413 })
  })

  test("a body stream that errors is the incomplete body 400; a 413 is not", async () => {
    const dropped = (declared: boolean) =>
      createEvent(
        new Request("http://localhost/", {
          method: "POST",
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode("abc"))
            },
            pull() {
              throw new Error("aborted")
            },
          }),
          headers: declared ? { "content-length": "1000" } : {},
          duplex: "half",
        } as RequestInit),
      )
    for (const declared of [false, true]) {
      const error = await readBodyBytes(dropped(declared)).catch((e: unknown) => e)
      expect(error).toMatchObject({ status: 400, message: "Request body was not completed" })
      expect(isIncompleteBody(error)).toBe(true)
    }
    const large = await readBodyBytes(post("12345", "text/plain"), { maxBodySize: 4 }).catch((e: unknown) => e)
    expect(large).toMatchObject({ status: 413 })
    expect(isIncompleteBody(large)).toBe(false)
    expect(isIncompleteBody(new Error("Request body was not completed"))).toBe(false)
  })

  test("the body is read once; readBodyBytes, readBody and readFormData share it", async () => {
    const e = post("a=1", "application/x-www-form-urlencoded")
    expect(new TextDecoder().decode(await readBodyBytes(e))).toBe("a=1")
    expect(await readBody(e)).toEqual({ a: "1" })
    expect((await readFormData(e)).get("a")).toBe("1")
  })

  test("readFormData rejects non-form bodies with 415 and broken multipart with 400", async () => {
    await expect(readFormData(post("{}", "application/json"))).rejects.toMatchObject({ status: 415 })
    await expect(readFormData(post("garbage", "multipart/form-data; boundary=zzz"))).rejects.toMatchObject({
      status: 400,
    })
  })

  test("readValidatedBody: the validator's value, or 400 with its message", async () => {
    const parse = (value: unknown) => {
      if (typeof (value as { name?: unknown }).name !== "string") throw new TypeError("name is required")
      return value as { name: string }
    }
    expect(await readValidatedBody(post('{"name":"ada"}', "application/json"), parse)).toEqual({ name: "ada" })
    await expect(readValidatedBody(post("{}", "application/json"), parse)).rejects.toMatchObject({
      status: 400,
      message: "name is required",
    })
    await expect(readValidatedBody(post("{x", "application/json"), parse)).rejects.toMatchObject({
      status: 400,
      message: "Invalid JSON body",
    })
  })
})

describe("Standard Schema in readValidatedBody and getValidatedQuery", () => {
  const issues = [{ message: "name must be a string", path: ["name"] }]
  const schema = <T>(
    check: (value: unknown) => StandardSchemaV1.Result<T> | Promise<StandardSchemaV1.Result<T>>,
  ): StandardSchemaV1<unknown, T> => ({
    "~standard": { version: 1, vendor: "test", validate: check },
  })
  const named = schema<{ name: string; upper: string }>((value) => {
    const name = (value as { name?: unknown } | undefined)?.name
    return typeof name === "string" ? { value: { name, upper: name.toUpperCase() } } : { issues }
  })

  test("readValidatedBody returns the schema's output value", async () => {
    const result = await readValidatedBody(post('{"name":"ada"}', "application/json"), named)
    expect(result).toEqual({ name: "ada", upper: "ADA" })
    const typed: { name: string; upper: string } = result
    expect(typed.upper).toBe("ADA")
  })

  test("readValidatedBody answers 400 Validation failed with the schema's issues", async () => {
    await expect(readValidatedBody(post("{}", "application/json"), named)).rejects.toMatchObject({
      status: 400,
      message: "Validation failed",
      data: { issues },
    })
  })

  test("getValidatedQuery returns the output value and answers 400 with the issues", async () => {
    const byQuery = schema<{ n: number }>((value) => {
      const n = Number((value as { n?: string }).n)
      return Number.isNaN(n) ? { issues: [{ message: "n must be a number", path: ["n"] }] } : { value: { n } }
    })
    expect(await getValidatedQuery(event(undefined, "http://localhost/x?n=4"), byQuery)).toEqual({ n: 4 })
    await expect(getValidatedQuery(event(undefined, "http://localhost/x?n=x"), byQuery)).rejects.toMatchObject({
      status: 400,
      message: "Validation failed",
      data: { issues: [{ message: "n must be a number", path: ["n"] }] },
    })
  })

  test("an async schema is awaited, and a schema that throws is a masked 400", async () => {
    const later = schema<number>(async () => ({ value: 7 }))
    expect(await readValidatedBody(post("1", "application/json"), later)).toBe(7)
    const broken = schema<number>(() => {
      throw new Error("schema exploded")
    })
    await expect(readValidatedBody(post("1", "application/json"), broken)).rejects.toMatchObject({
      status: 400,
      message: "Validation failed",
    })
  })

  test("a function returning false is a 400; true and undefined return the value read; other results are returned", async () => {
    const hasName = (b: unknown) => typeof (b as { name?: unknown }).name === "string"
    await expect(readValidatedBody(post("{}", "application/json"), hasName)).rejects.toMatchObject({
      status: 400,
      message: "Validation failed",
    })
    expect(await readValidatedBody(post('{"name":"a"}', "application/json"), hasName)).toEqual({ name: "a" })
    expect(await readValidatedBody(post('{"name":"a"}', "application/json"), () => undefined)).toEqual({ name: "a" })
    expect(await readValidatedBody(post('{"name":"a"}', "application/json"), async () => 0)).toBe(0)
    expect(await readValidatedBody(post('{"name":"a"}', "application/json"), () => "x")).toBe("x")
    await expect(getValidatedQuery(event(undefined, "http://localhost/x"), () => false)).rejects.toMatchObject({
      status: 400,
      message: "Validation failed",
    })
    expect(await getValidatedQuery(event(undefined, "http://localhost/x?a=1"), () => true)).toEqual({ a: "1" })
  })

  test("types: a StandardSchemaV1<unknown, { n: number }> gives Promise<{ n: number }>", async () => {
    const typed = schema<{ n: number }>((value) => ({ value: value as { n: number } }))
    const body: Promise<{ n: number }> = readValidatedBody(post("{}", "application/json"), typed)
    const query: Promise<{ n: number }> = getValidatedQuery(event(), typed)
    const bool: Promise<unknown> = readValidatedBody(
      post("{}", "application/json"),
      (value) => typeof value === "object",
    )
    // @ts-expect-error the output is { n: number }, not a string
    const wrong: Promise<string> = body
    await Promise.allSettled([body, query, bool, wrong])
  })
})

describe("headers and status", () => {
  test("getRequestHeader reads the request; set/append write the response", () => {
    const e = event({ headers: { "x-in": "1" } })
    expect(getRequestHeader(e, "X-In")).toBe("1")
    expect(getRequestHeader(e, "x-none")).toBeUndefined()
    setHeader(e, "x-a", 1)
    setHeaders(e, { "x-b": "2", "x-c": 3 })
    appendHeader(e, "vary", "accept")
    appendHeader(e, "vary", "cookie")
    expect(e.response.headers.get("x-a")).toBe("1")
    expect(e.response.headers.get("x-c")).toBe("3")
    expect(e.response.headers.get("vary")).toBe("accept, cookie")
  })

  test("header values with CR/LF are refused", () => {
    expect(() => setHeader(event(), "x-a", "a\r\nset-cookie: evil=1")).toThrow()
  })

  test("setResponseStatus sets code and text; bad values throw", () => {
    const e = event()
    setResponseStatus(e, 201, "Created it")
    expect(toResponse({}, e).status).toBe(201)
    expect(toResponse({}, e).statusText).toBe("Created it")
    expect(() => setResponseStatus(e, 99)).toThrow(DiagnosticError)
    expect(() => setResponseStatus(e, 200, "a\r\nb")).toThrow(DiagnosticError)
  })

  test("getRequestHeaders returns lower-case names and joins repeated values with a comma", () => {
    const headers = new Headers({ "X-One": "1" })
    headers.append("Accept", "a")
    headers.append("Accept", "b")
    expect(getRequestHeaders(event({ headers }))).toEqual({ "x-one": "1", accept: "a, b" })
  })

  test("utils.ts and hamur/server export neither getHeader nor setStatus", async () => {
    const modules = [await import("./utils.ts"), await import("./index.ts")]
    for (const module of modules) {
      expect("getHeader" in module).toBe(false)
      expect("setStatus" in module).toBe(false)
    }
  })

  test("sendRedirect returns a redirect that keeps event headers once", async () => {
    const e = event()
    setCookie(e, "a", "1")
    const response = (await runHandler(
      eventHandler((ev) => sendRedirect(ev, "/login")),
      e,
    ))!
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/login")
    expect(response.headers.getSetCookie()).toEqual(["a=1; Path=/"])
    expect(sendRedirect(e, "/x", 301).status).toBe(301)
    expect(() => sendRedirect(e, "/x", 200)).toThrow(diagnostic("HAMUR_E2448", "Invalid redirect status 200"))
    expect(sendRedirect(e, "/x\r\nset-cookie: a=b").headers.get("location")).toBe("/xset-cookie: a=b")
  })

  test("sendRedirect to another origin needs { external: true }; only http(s) is sent", () => {
    const e = event(undefined, "https://app.test/x")
    const original = console.error
    console.error = () => {}
    try {
      for (const to of ["https://evil.com/", "//evil.com", "/\\evil.com", "\\\\evil.com", "http://app.test/a"]) {
        expect(() => sendRedirect(e, to)).toThrow()
      }
      const refused = (() => {
        try {
          sendRedirect(e, "https://evil.com/")
        } catch (error) {
          return error as { status: number; message: string }
        }
      })()
      expect(refused?.status).toBe(500)
      expect(refused?.message).not.toContain("evil")
      expect(() => sendRedirect(e, "javascript:alert(1)", { external: true })).toThrow(
        'Link target "javascript:…" blocked by app.linkProtocols',
      )
      expect(() => sendRedirect(e, "/x", { status: 200 })).toThrow(
        diagnostic("HAMUR_E2448", "Invalid redirect status 200"),
      )
    } finally {
      console.error = original
    }
    expect(sendRedirect(e, "https://app.test/a").headers.get("location")).toBe("https://app.test/a")
    expect(sendRedirect(e, "https://evil.com/", { external: true }).headers.get("location")).toBe("https://evil.com/")
    const moved = sendRedirect(e, "//evil.com", { external: true, status: 307 })
    expect([moved.status, moved.headers.get("location")]).toEqual([307, "//evil.com"])
  })
})

describe("cookies", () => {
  test("parse edge cases: spaces, quotes, first wins, no '=', bad escapes, '=' in value", () => {
    expect(parseCookies(' a=1 ;b="two words"; a=2; flag; c=%E0%A4%A; d=x=y; e=; =v')).toEqual({
      a: "1",
      b: "two words",
      c: "%E0%A4%A",
      d: "x=y",
      e: "",
    })
    expect(parseCookies(null)).toEqual({})
    expect(parseCookies("")).toEqual({})
  })

  test("cookie names like Object.prototype members stay plain data", () => {
    const cookies = parseCookies("__proto__=a; constructor=b")
    expect(Object.getOwnPropertyDescriptor(cookies, "__proto__")?.value).toBe("a")
    expect(Object.getPrototypeOf(cookies)).toBe(Object.prototype)
    expect(getCookie(event({ headers: { cookie: "__proto__=a; constructor=b" } }), "__proto__")).toBe("a")
    expect(getCookie(event({ headers: { cookie: "constructor=b" } }), "constructor")).toBe("b")
    expect(getCookie(event(), "constructor")).toBeUndefined()
    expect(getCookie(event(), "toString")).toBeUndefined()
  })

  test("getCookie decodes the value", () => {
    expect(getCookie(event({ headers: { cookie: "s=a%20b%3Bc" } }), "s")).toBe("a b;c")
    expect(getCookie(event(), "s")).toBeUndefined()
  })

  test("serialize: every option, encoded value, default path", () => {
    expect(
      serializeCookie("s", "a b;c", {
        maxAge: 60.9,
        expires: new Date(Date.UTC(2030, 0, 1)),
        domain: "example.com",
        path: "/app",
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        partitioned: true,
      }),
    ).toBe(
      "s=a%20b%3Bc; Max-Age=60; Expires=Tue, 01 Jan 2030 00:00:00 GMT; Domain=example.com; Path=/app; HttpOnly; Secure; SameSite=Lax; Partitioned",
    )
    expect(serializeCookie("s", "")).toBe("s=; Path=/")
  })

  test("serialize refuses names and attributes that would inject", () => {
    expect(() => serializeCookie("a b", "x")).toThrow(DiagnosticError)
    expect(() => serializeCookie("a;b", "x")).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "x", { path: "/; Domain=evil" })).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "x", { domain: "a.com\r\nx" })).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "x", { maxAge: Number.NaN })).toThrow(DiagnosticError)
  })

  test("setCookie replaces the same name, keeps others; deleteCookie expires it", () => {
    const e = event()
    setCookie(e, "a", "1")
    setCookie(e, "b", "2")
    setCookie(e, "a", "3", { httpOnly: true })
    expect(e.response.headers.getSetCookie()).toEqual(["b=2; Path=/", "a=3; Path=/; HttpOnly"])
    deleteCookie(e, "b")
    expect(e.response.headers.getSetCookie()).toEqual([
      "a=3; Path=/; HttpOnly",
      "b=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/",
    ])
  })

  test("a cookie is replaced only by the same name, domain and path", () => {
    const moved = event()
    deleteCookie(moved, "sid", { path: "/admin" })
    setCookie(moved, "sid", "v", { path: "/" })
    expect(moved.response.headers.getSetCookie()).toEqual([
      "sid=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/admin",
      "sid=v; Path=/",
    ])

    const twice = event()
    setCookie(twice, "sid", "1", { path: "/a" })
    setCookie(twice, "sid", "2", { path: "/a" })
    expect(twice.response.headers.getSetCookie()).toEqual(["sid=2; Path=/a"])

    const domains = event()
    setCookie(domains, "sid", "1", { domain: "a.example.com" })
    setCookie(domains, "sid", "2", { domain: "b.example.com" })
    setCookie(domains, "sid", "3")
    expect(domains.response.headers.getSetCookie()).toHaveLength(3)

    const same = event()
    setCookie(same, "sid", "1", { domain: ".Example.com" })
    setCookie(same, "sid", "2", { domain: "example.com" })
    expect(same.response.headers.getSetCookie()).toEqual(["sid=2; Domain=example.com; Path=/"])

    const names = event()
    setCookie(names, "sid", "1")
    setCookie(names, "sid2", "1")
    setCookie(names, "SID", "1")
    expect(names.response.headers.getSetCookie()).toHaveLength(3)
  })
})

describe("request IP and URL", () => {
  test("getRequestIP: the preset address, x-forwarded-for only when asked", () => {
    const e = event({ headers: { "x-forwarded-for": " 203.0.113.9 , 10.0.0.1" } }, undefined, { address: "10.0.0.2" })
    expect(getRequestIP(e)).toBe("10.0.0.2")
    expect(getRequestIP(e, { xForwardedFor: true })).toBe("10.0.0.1")
    expect(getRequestIP(event(undefined, undefined, { address: "::1" }), { xForwardedFor: true })).toBe("::1")
    expect(getRequestIP(event())).toBeUndefined()
  })

  test("getRequestIP reads x-forwarded-for from the right with trustedHops", () => {
    const e = event({ headers: { "x-forwarded-for": "10.0.0.1, 203.0.113.7" } }, undefined, { address: "10.0.0.2" })
    expect(getRequestIP(e, { xForwardedFor: true })).toBe("203.0.113.7")
    expect(getRequestIP(e, { xForwardedFor: true, trustedHops: 1 })).toBe("203.0.113.7")
    expect(getRequestIP(e, { xForwardedFor: true, trustedHops: 2 })).toBe("10.0.0.1")
    expect(getRequestIP(e, { xForwardedFor: true, trustedHops: 3 })).toBe("10.0.0.1")
    expect(getRequestIP(e, { trustedHops: 2 })).toBe("10.0.0.2")
    const one = event({ headers: { "x-forwarded-for": "198.51.100.4" } })
    expect(getRequestIP(one, { xForwardedFor: true, trustedHops: 3 })).toBe("198.51.100.4")
    expect(getRequestIP(event(undefined, undefined, { address: "::1" }), { xForwardedFor: true, trustedHops: 2 })).toBe(
      "::1",
    )
  })

  test("getRequestIP: a client-chosen first entry is not taken behind an appending proxy", () => {
    const e = event({ headers: { "x-forwarded-for": "127.0.0.1, 203.0.113.7" } })
    expect(getRequestIP(e, { xForwardedFor: true })).toBe("203.0.113.7")
  })

  test("getRequestIP: trustedHops outside 1 to 10 or not an integer is a TypeError", () => {
    const e = event({ headers: { "x-forwarded-for": "10.0.0.1" } })
    for (const trustedHops of [0, 11, 1.5, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => getRequestIP(e, { xForwardedFor: true, trustedHops })).toThrow(
        diagnostic("HAMUR_E2449", "trustedHops must be an integer from 1 to 10"),
      )
    }
    expect(getRequestIP(e, { xForwardedFor: true, trustedHops: 10 })).toBe("10.0.0.1")
  })

  test("getRequestURL ignores x-forwarded-* unless trustProxy", () => {
    const headers = { "x-forwarded-host": "example.com, proxy", "x-forwarded-proto": "https" }
    expect(getRequestURL(event({ headers }, "http://localhost:3000/a?b=1")).href).toBe("http://localhost:3000/a?b=1")
    expect(getRequestURL(event({ headers }, "http://localhost:3000/a?b=1", { trustProxy: true })).href).toBe(
      "https://example.com/a?b=1",
    )
  })

  test("getRequestURL drops forwarded values that are not a host or http(s)", () => {
    const headers = { "x-forwarded-host": "evil.com/path@x", "x-forwarded-proto": "javascript" }
    expect(getRequestURL(event({ headers }, "http://localhost/a", { trustProxy: true })).href).toBe(
      "http://localhost/a",
    )
  })

  test("a public origin replaces the scheme, host and port of getRequestURL; Host and x-forwarded-* never change it", () => {
    const origin = "https://example.com"
    expect(getRequestURL(event({}, "http://127.0.0.1:3000/a?b=1", { origin })).href).toBe("https://example.com/a?b=1")
    expect(getRequestURL(event({}, "http://evil.test/a", { origin })).href).toBe("https://example.com/a")
    expect(getRequestURL(event({}, "http://127.0.0.1:3000//evil.test/x", { origin })).href).toBe(
      "https://example.com//evil.test/x",
    )
    expect(getRequestURL(event({}, "http://127.0.0.1/", { origin: "http://a.test:8443" })).origin).toBe(
      "http://a.test:8443",
    )
    const headers = { "x-forwarded-host": "evil.test", "x-forwarded-proto": "http" }
    expect(getRequestURL(event({ headers }, "http://127.0.0.1:3000/p", { origin, trustProxy: true })).href).toBe(
      "https://example.com/p",
    )
    expect(
      getRequestURL(
        event({ headers }, "http://127.0.0.1:3000/p", { origin, trustProxy: true, allowedHosts: ["evil.test"] }),
      ).origin,
    ).toBe(origin)
  })

  test("sendRedirect compares the public origin for an external target", () => {
    const e = event({}, "http://127.0.0.1:3000/x", { origin: "https://example.com" })
    expect(sendRedirect(e, "https://example.com/x").headers.get("location")).toBe("https://example.com/x")
    const original = console.error
    console.error = () => {}
    try {
      expect(() => sendRedirect(e, "http://127.0.0.1:3000/x")).toThrow(
        "Redirect to another origin needs sendRedirect(event, to, { external: true })",
      )
    } finally {
      console.error = original
    }
  })

  test("under trustProxy, x-forwarded-host counts only for a host server.allowedHosts lists", async () => {
    const options = { trustProxy: true, allowedHosts: ["a.example.com", ".example.org"] }
    const at = (host: string, extra?: CreateEventOptions) =>
      event({ headers: { "x-forwarded-host": host, "x-forwarded-proto": "https" } }, "http://in.test:8080/p?q=1", {
        ...options,
        ...extra,
      })
    expect(getRequestURL(at("evil.test")).href).toBe("https://in.test:8080/p?q=1")
    expect(getRequestURL(at("a.example.com")).href).toBe("https://a.example.com/p?q=1")
    expect(getRequestURL(at("A.Example.COM:8443")).host).toBe("a.example.com:8443")
    expect(getRequestURL(at("www.example.org")).host).toBe("www.example.org")
    expect(getRequestURL(at("example.org")).host).toBe("example.org")
    expect(getRequestURL(at("b.a.example.com")).host).toBe("in.test:8080")
    expect(getRequestURL(at("evil.test", { allowedHosts: true })).host).toBe("evil.test")
    expect(getRequestURL(at("a.example.com", { trustProxy: false })).href).toBe("http://in.test:8080/p?q=1")

    const base = "utils-test-c263"
    mountStorage(base, memoryDriver())
    const page = cachedHandler((e) => `host ${getRequestURL(e).host}`, { maxAge: 60, base })
    const answer = async (host: string, extra?: CreateEventOptions) => (await runHandler(page, at(host, extra))).text()
    expect(await answer("evil.test")).toBe("host in.test:8080")
    expect(await answer("other.evil")).toBe("host in.test:8080")
    expect(await useStorage(base).getKeys()).toHaveLength(1)
    expect(await answer("a.example.com")).toBe("host a.example.com")
    expect(await useStorage(base).getKeys()).toHaveLength(2)
    expect(await answer("a.example.com", { trustProxy: false })).toBe("host in.test:8080")
    expect(await useStorage(base).getKeys()).toHaveLength(2)
  })
})

describe("createEventStream", () => {
  test("pushes server-sent events and closes", async () => {
    const e = event()
    setHeader(e, "x-a", "1")
    const stream = createEventStream(e)
    stream.push("hello")
    stream.push({ n: 1 })
    stream.push("two\nlines")
    stream.close()
    stream.push("ignored")
    const response = toResponse(stream.send(), e)
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
    expect(response.headers.get("cache-control")).toBe("no-cache")
    expect(response.headers.get("x-a")).toBe("1")
    expect(await response.text()).toBe('data: hello\n\ndata: {"n":1}\n\ndata: two\ndata: lines\n\n')
  })

  test("an aborted request closes the stream", async () => {
    const controller = new AbortController()
    const stream = createEventStream(event({ signal: controller.signal }))
    stream.push("a")
    controller.abort()
    expect(await stream.send().text()).toBe("data: a\n\n")
  })
})

test("useGlobalCss returns the event's list as a new array, and [] for an event without one", () => {
  const e = event(undefined, undefined, { globalCss: () => ["/_a/g.css", "/_a/h.css"] })
  const first = useGlobalCss(e)
  expect(first).toEqual(["/_a/g.css", "/_a/h.css"])
  first.push("/changed.css")
  expect(useGlobalCss(e)).toEqual(["/_a/g.css", "/_a/h.css"])
  expect(useGlobalCss(event())).toEqual([])
})
