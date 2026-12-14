import { expect, test } from "bun:test"
import { deleteChunkedCookie, getChunkedCookie, setChunkedCookie } from "./chunked-cookie.ts"
import { parseCookies } from "../shared/cookie.ts"
import { createEvent } from "./event.ts"
import { unseal, useSession } from "./session.ts"

const password = "a-password-that-is-32-chars-long"
const event = (cookie?: string) => createEvent(new Request("http://localhost/", cookie ? { headers: { cookie } } : {}))
const lines = (e: ReturnType<typeof event>) => e.response.headers.getSetCookie()

function jar(e: ReturnType<typeof event>, base: Record<string, string> = {}): string {
  const cookies = new Map(Object.entries(base))
  for (const line of lines(e)) {
    const [pair = "", ...attributes] = line.split(";")
    const name = pair.slice(0, pair.indexOf("="))
    const value = pair.slice(pair.indexOf("=") + 1)
    if (attributes.some((attribute) => attribute.trim() === "Max-Age=0")) cookies.delete(name)
    else cookies.set(name, value)
  }
  return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ")
}

test("a 5 KB session round-trips through 2 chunks and open() reads the joined seal", async () => {
  const first = event()
  const session = await useSession(first, { password })
  await session.update({ blob: "x".repeat(3800), n: 1 })
  const written = lines(first)
  expect(written.map((line) => line.split("=")[0])).toEqual([
    "__Host-hamur-session",
    "__Host-hamur-session.0",
    "__Host-hamur-session.1",
  ])
  expect(written[0]).toStartWith("__Host-hamur-session=chunks-2;")
  for (const line of written) expect(line.split(";")[0]!.length).toBeLessThanOrEqual(4096)

  const header = jar(first)
  const joined = getChunkedCookie(event(header), "__Host-hamur-session")!
  expect(joined.length).toBeGreaterThan(4096)
  expect(joined.length).toBeLessThanOrEqual(6144)
  expect(await unseal(joined, password, "__Host-hamur-session")).toMatchObject({ data: { n: 1 } })

  const next = await useSession(event(header), { password })
  expect(next.data).toEqual({ blob: "x".repeat(3800), n: 1 })
  expect(next.id).toBe(session.id)
})

test("shrinking to 1 KB deletes name.1 and name.0", async () => {
  const first = event()
  await (await useSession(first, { password })).update({ blob: "x".repeat(3800) })
  const header = jar(first)

  const second = event(header)
  const session = await useSession(second, { password })
  await session.update({ blob: "y".repeat(700) })
  const written = lines(second)
  expect(written.find((line) => line.startsWith("__Host-hamur-session="))).not.toContain("chunks-")
  expect(written).toContain(
    "__Host-hamur-session.1=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; HttpOnly; Secure; SameSite=Lax",
  )
  expect(written.some((line) => line.startsWith("__Host-hamur-session.0=; Max-Age=0"))).toBe(true)
  expect((await useSession(event(jar(second, parseCookies(header))), { password })).data).toEqual({
    blob: "y".repeat(700),
  })
})

test("clear deletes the marker and the chunks", async () => {
  const first = event()
  await (await useSession(first, { password })).update({ blob: "x".repeat(3800) })
  const second = event(jar(first))
  await (await useSession(second, { password })).clear()
  expect(
    lines(second)
      .map((line) => line.split("=")[0])
      .sort(),
  ).toEqual(["__Host-hamur-session", "__Host-hamur-session.0", "__Host-hamur-session.1"])
  expect(lines(second).every((line) => line.includes("Max-Age=0"))).toBe(true)
})

test("a missing or an extra chunk reads as an empty session", async () => {
  const first = event()
  await (await useSession(first, { password })).update({ blob: "x".repeat(3800) })
  const cookies = new Map(
    jar(first)
      .split("; ")
      .map((pair) => [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)] as const),
  )
  const without = (name: string) =>
    [...cookies]
      .filter(([key]) => key !== name)
      .map(([key, value]) => `${key}=${value}`)
      .join("; ")
  expect((await useSession(event(jar(first)), { password })).data.blob).toBeDefined()
  expect((await useSession(event(without("__Host-hamur-session.0")), { password })).data).toEqual({})
  expect((await useSession(event(without("__Host-hamur-session.1")), { password })).data).toEqual({})
  expect((await useSession(event(`${jar(first)}; __Host-hamur-session.2=zz`), { password })).data).toEqual({})
})

test("6.5 KB throws the 6144-byte TypeError and writes nothing", async () => {
  const e = event()
  expect(() => setChunkedCookie(e, "hamur-session", "x".repeat(6500))).toThrow(
    new TypeError('cookie "hamur-session" would need more than 6144 bytes; keep the data in a session store'),
  )
  expect(lines(e)).toEqual([])
})

test("the sum of the name=value bytes is at most 6144 and reaches it", () => {
  const total = (size: number) => {
    const probe = event()
    try {
      setChunkedCookie(probe, "c", "x".repeat(size))
    } catch {
      return Infinity
    }
    return lines(probe).reduce((sum, line) => sum + line.split(";")[0]!.length, 0)
  }
  expect(total(4096)).toBeLessThan(6144)
  let size = 4096
  while (total(size + 1) <= 6144) size += 1
  expect(total(size)).toBe(6144)
  expect(() => setChunkedCookie(event(), "c", "x".repeat(size + 1))).toThrow("more than 6144 bytes")
})

test("the cookie line with the 2 chunks and 1 KiB of other cookies stays under 8 KiB", async () => {
  const first = event()
  await (await useSession(first, { password })).update({ blob: "x".repeat(3800) })
  const other = `other=${"o".repeat(1024 - 6)}`
  const line = `${jar(first)}; ${other}`
  expect(new TextEncoder().encode(line).length).toBeLessThan(8192)
  expect(Buffer.byteLength(line)).toBeLessThanOrEqual(6144 + 2 * "; ".length + 1024)
})

test("a value is cut between escapes and keeps its attributes", () => {
  const value = "é".repeat(800)
  const e = event()
  setChunkedCookie(e, "n", value, { path: "/", httpOnly: true, maxAge: 60 })
  expect(lines(e)).toHaveLength(3)
  for (const line of lines(e)) expect(line).toContain("Max-Age=60")
  expect(getChunkedCookie(event(jar(e)), "n")).toBe(value)
})

test("a small value is one plain cookie and a later write drops the chunks of the response", () => {
  const e = event()
  setChunkedCookie(e, "n", "x".repeat(5000))
  setChunkedCookie(e, "n", "small")
  expect(lines(e).find((line) => line.startsWith("n="))).toStartWith("n=small;")
  expect(
    lines(e)
      .filter((line) => line.includes("Max-Age=0"))
      .map((line) => line.split("=")[0])
      .sort(),
  ).toEqual(["n.0", "n.1"])
  expect(getChunkedCookie(event("n=small"), "n")).toBe("small")
  expect(getChunkedCookie(event(), "n")).toBeUndefined()
})

test("deleteChunkedCookie deletes what the request carries", () => {
  const e = event("n=chunks-2; n.0=a; n.1=b; other=1")
  deleteChunkedCookie(e, "n")
  expect(
    lines(e)
      .map((line) => line.split("=")[0])
      .sort(),
  ).toEqual(["n", "n.0", "n.1"])
})

test("a name that leaves no room for a chunk throws instead of hanging", () => {
  const e = event()
  expect(() => setChunkedCookie(e, "n".repeat(4100), "x".repeat(5000))).toThrow("more than 6144 bytes")
  expect(() => setChunkedCookie(e, "n".repeat(2500), "x".repeat(4000))).toThrow("more than 6144 bytes")
})

test("a value that looks like a marker round-trips", () => {
  for (const value of ["chunks-1", "chunks-2"]) {
    const e = event()
    setChunkedCookie(e, "n", value)
    expect(getChunkedCookie(event(jar(e)), "n")).toBe(value)
  }
})

test("only the indexes 0 and 1 are chunks: sid.01 is neither read nor deleted", () => {
  const e = event("sid=chunks-2; sid.0=a; sid.1=b; sid.01=z")
  expect(getChunkedCookie(e, "sid")).toBe("ab")
  deleteChunkedCookie(e, "sid")
  expect(
    lines(e)
      .map((line) => line.split("=")[0])
      .sort(),
  ).toEqual(["sid", "sid.0", "sid.1"])
  expect(getChunkedCookie(event("sid=chunks-1; sid.01=z"), "sid")).toBeUndefined()
})

test("signed options throw", () => {
  const e = event()
  expect(() => setChunkedCookie(e, "n", "v", { signed: true } as never)).toThrow(
    'HAMUR_E2288 setChunkedCookie cannot sign cookie "n": signed cookies cannot be chunked',
  )
  expect(lines(e)).toEqual([])
})
