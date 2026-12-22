import { describe, expect, test } from "bun:test"
import { createLogger, type LogRecord } from "../log/index.ts"
import { createEvent, type CreateEventOptions, type HamurEvent } from "./event.ts"
import { getRequestFingerprint } from "./fingerprint.ts"
import { ipRestriction } from "./ip-restriction.ts"
import { addressKey, isIPInRange, type IPRestrictionOptions } from "../shared/ip-ranges.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

const eventFrom = (
  options: CreateEventOptions & { headers?: Record<string, string>; method?: string; path?: string } = {},
): HamurEvent =>
  createEvent(
    new Request(`http://localhost${options.path ?? "/admin"}`, { method: options.method, headers: options.headers }),
    options,
  )

async function status(step: ReturnType<typeof ipRestriction>, event: HamurEvent): Promise<number | undefined> {
  try {
    await step({ event, input: undefined, context: {}, next: async () => undefined })
    return 200
  } catch (error) {
    expect((error as Error).message).toBe("Forbidden")
    return (error as { status?: number }).status
  }
}

describe("isIPInRange", () => {
  test("IPv4 ranges", () => {
    expect(isIPInRange("10.1.2.3", "10.0.0.0/8")).toBe(true)
    expect(isIPInRange("11.0.0.1", "10.0.0.0/8")).toBe(false)
    expect(isIPInRange("192.168.1.130", "192.168.1.128/25")).toBe(true)
    expect(isIPInRange("192.168.1.127", "192.168.1.128/25")).toBe(false)
    expect(isIPInRange("203.0.113.9", "0.0.0.0/0")).toBe(true)
    expect(isIPInRange("203.0.113.9", "203.0.113.9")).toBe(true)
    expect(isIPInRange("203.0.113.10", "203.0.113.9/32")).toBe(false)
  })

  test("IPv6 ranges, with :: and an IPv4 tail", () => {
    expect(isIPInRange("2001:db8::1", "2001:db8::/32")).toBe(true)
    expect(isIPInRange("2001:db9::1", "2001:db8::/32")).toBe(false)
    expect(isIPInRange("2001:0DB8:0000:0000:0000:0000:0000:0001", "2001:db8::/32")).toBe(true)
    expect(isIPInRange("::1", "::1/128")).toBe(true)
    expect(isIPInRange("64:ff9b::192.0.2.33", "64:ff9b::/96")).toBe(true)
    expect(isIPInRange("fe80::1", "fe80::/10")).toBe(true)
    expect(isIPInRange("fec0::1", "fe80::/10")).toBe(false)
  })

  test("every address in ::ffff:0:0/96, dotted or hex, compares as its IPv4 address, in the address and in the range", () => {
    expect(isIPInRange("::ffff:10.0.0.1", "10.0.0.0/8")).toBe(true)
    expect(isIPInRange("::ffff:a00:1", "10.0.0.0/8")).toBe(true)
    expect(isIPInRange("0:0:0:0:0:ffff:0a00:0001", "10.0.0.0/8")).toBe(true)
    expect(isIPInRange("::FFFF:A00:1", "10.0.0.0/8")).toBe(true)
    expect(isIPInRange("10.0.0.1", "::ffff:10.0.0.0/104")).toBe(true)
    expect(isIPInRange("10.0.0.1", "::ffff:a00:0/104")).toBe(true)
    expect(isIPInRange("::ffff:b00:1", "10.0.0.0/8")).toBe(false)
    expect(isIPInRange("::a00:1", "10.0.0.0/8")).toBe(false)
  })

  test("an address that does not parse is in no range", () => {
    for (const ip of [
      "010.0.0.1",
      "10.0.0",
      "10.0.0.256",
      "1.2.3.4.5",
      "fe80::1%eth0",
      "fe80::1%1",
      "1::2::3",
      "1:2:3:4:5:6:7:8:9",
      "1:2:3:4:5:6:7:8::",
      "12345::1",
      "::1.2.3",
      "",
      "garbage",
      " 10.0.0.1",
    ]) {
      expect([ip, isIPInRange(ip, "0.0.0.0/0") || isIPInRange(ip, "::/0")]).toEqual([ip, false])
    }
  })

  test("a range that does not parse throws", () => {
    for (const cidr of [
      "10.0.0.0/33",
      "2001:db8::/129",
      "10.0.0.0/08",
      "10.0.0.0/",
      "010.0.0.0/8",
      "fe80::%eth0/64",
      "10.0.0.0/8/8",
    ]) {
      expect(() => isIPInRange("10.0.0.1", cidr)).toThrow(
        new DiagnosticError("HAMUR_E2318", `isIPInRange: ${JSON.stringify(cidr)} is not an IP range`),
      )
    }
  })
})

describe("addressKey", () => {
  const keys = (addresses: string[]) => addresses.map((address) => [address, addressKey(address)])

  test("every spelling of an IPv6 address gives its /64", () => {
    const spellings = [
      "2001:db8:1:2::1",
      "2001:0DB8:0001:0002:FFFF:EEEE:DDDD:CCCC",
      "2001:db8:1:2:0:0:192.0.2.33",
      "2001:db8:1:2::1%eth0",
      "[2001:db8:1:2::1]",
      "[2001:db8:1:2::1%25eth0]:443",
    ]
    expect(keys(spellings)).toEqual(spellings.map((address) => [address, "2001:db8:1:2::/64"]))
    expect(keys(["2001:db8:1:3::1", "2001:db8::1", "::1", "fe80::1%1"])).toEqual([
      ["2001:db8:1:3::1", "2001:db8:1:3::/64"],
      ["2001:db8::1", "2001:db8:0:0::/64"],
      ["::1", "0:0:0:0::/64"],
      ["fe80::1%1", "fe80:0:0:0::/64"],
    ])
  })

  test("an IPv4 address stays whole, IPv4-mapped and with a port too", () => {
    const spellings = [
      "203.0.113.9",
      "203.0.113.9:51234",
      "::ffff:203.0.113.9",
      "::FFFF:CB00:7109",
      "0:0:0:0:0:ffff:cb00:7109",
      "[::ffff:203.0.113.9]:443",
      "::ffff:203.0.113.9%eth0",
    ]
    expect(keys(spellings)).toEqual(spellings.map((address) => [address, "203.0.113.9"]))
    expect(addressKey("::ffff:203.0.113.10")).toBe("203.0.113.10")
  })

  test("text that is no address stays as it is", () => {
    const texts = ["", "unknown", "010.0.0.1", "10.0.0.256", "1::2::3", "[garbage]:1", "2001:db8::/32", "host%zone"]
    expect(keys(texts)).toEqual(texts.map((text) => [text, text]))
  })
})

describe("ipRestriction", () => {
  test("a deny list blocks an address in it with 403 and passes one outside", async () => {
    const step = ipRestriction({ deny: ["10.0.0.0/8"] })
    expect(await status(step, eventFrom({ address: "10.1.2.3" }))).toBe(403)
    expect(await status(step, eventFrom({ address: "11.0.0.1" }))).toBe(200)
    expect(await status(step, eventFrom({ address: "::ffff:10.0.0.1" }))).toBe(403)
    expect(await status(step, eventFrom({ address: "::ffff:a00:1" }))).toBe(403)
  })

  test("an allow list passes only its ranges; deny is read first", async () => {
    const step = ipRestriction({ allow: ["10.0.0.0/8", "2001:db8::/32"], deny: ["10.9.0.0/16"] })
    expect(await status(step, eventFrom({ address: "10.1.2.3" }))).toBe(200)
    expect(await status(step, eventFrom({ address: "2001:db8::1" }))).toBe(200)
    expect(await status(step, eventFrom({ address: "10.9.1.1" }))).toBe(403)
    expect(await status(step, eventFrom({ address: "203.0.113.1" }))).toBe(403)
  })

  test("the address comes from server.requestIP", async () => {
    const step = ipRestriction({ allow: ["198.51.100.0/24"] })
    const requestIP = { xForwardedFor: true, trustedHops: 2 }
    expect(
      await status(
        step,
        eventFrom({
          address: "10.0.0.9",
          requestIP,
          headers: { "x-forwarded-for": "1.1.1.1, 198.51.100.7, 10.0.0.1" },
        }),
      ),
    ).toBe(200)
    expect(
      await status(
        step,
        eventFrom({
          address: "10.0.0.9",
          requestIP,
          headers: { "x-forwarded-for": "198.51.100.7, 1.1.1.1, 10.0.0.1" },
        }),
      ),
    ).toBe(403)
  })

  test("a deny-only list refuses a request without an address and one it cannot read, and warns once per process for each", async () => {
    const { ipRestriction: fresh } = (await import(
      `./ip-restriction.ts?unreadable=${Date.now()}`
    )) as typeof import("./ip-restriction.ts")
    const records: LogRecord[] = []
    const telemetry = {
      logger: createLogger({ sink: { write: (record) => void records.push(record) } }),
      requestIdHeader: "x-request-id",
    }
    const step = fresh({ deny: ["10.0.0.0/8"] })
    const requestIP = { xForwardedFor: true }
    expect(await status(step, eventFrom({ telemetry }))).toBe(403)
    expect(
      await status(
        step,
        eventFrom({ telemetry, address: "203.0.113.1", requestIP, headers: { "x-forwarded-for": "010.0.0.1" } }),
      ),
    ).toBe(403)
    expect(await status(step, eventFrom({ telemetry, address: "fe80::1%eth0" }))).toBe(403)
    expect(
      await status(
        step,
        eventFrom({ telemetry, address: "203.0.113.1", requestIP, headers: { "x-forwarded-for": "garbage" } }),
      ),
    ).toBe(403)
    expect(await status(step, eventFrom({ telemetry, address: "203.0.113.1" }))).toBe(200)
    expect(records.filter((record) => record.level === "warn").map((record) => record.msg)).toEqual([
      diagnostic(
        "HAMUR_W2027",
        "ipRestriction: a request has no readable client address; refusing it (set server.requestIP)",
      ),
      diagnostic("HAMUR_W2027", 'ipRestriction: the client address "010.0.0.1" does not parse; refusing it'),
    ])
  })

  test("bad options throw when the step is made", () => {
    const made = (options: unknown) => () => ipRestriction(options as IPRestrictionOptions)
    expect(made({ deny: ["10.0.0.0/33"] })).toThrow(
      new DiagnosticError("HAMUR_E2318", 'ipRestriction: "10.0.0.0/33" is not an IP range'),
    )
    expect(made({ allow: ["10.0.0.0/8", "fe80::1%eth0"] })).toThrow(
      new DiagnosticError("HAMUR_E2318", 'ipRestriction: "fe80::1%eth0" is not an IP range'),
    )
    expect(made({ deny: [10] })).toThrow(new DiagnosticError("HAMUR_E2318", "ipRestriction: 10 is not an IP range"))
    expect(made({ allow: [] })).toThrow(
      new DiagnosticError("HAMUR_E2321", "ipRestriction allow is empty; omit it to allow every address"),
    )
    expect(made({ allow: "10.0.0.0/8" })).toThrow(
      new DiagnosticError("HAMUR_E2320", "ipRestriction allow must be an array of IP ranges"),
    )
    expect(made({})).toThrow(new DiagnosticError("HAMUR_E2319", "ipRestriction needs { allow } or { deny }"))
    expect(made(undefined)).toThrow(new DiagnosticError("HAMUR_E2319", "ipRestriction needs { allow } or { deny }"))
    expect(made({ deny: [] })).not.toThrow()
  })
})

describe("getRequestFingerprint", () => {
  const request = (userAgent: string, address = "203.0.113.1") =>
    eventFrom({ address, headers: { "user-agent": userAgent } })

  test("is the hex SHA-256 of the chosen parts joined with a line feed, the address alone by default", async () => {
    const digest = async (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")
    expect(await getRequestFingerprint(request("a"))).toBe(await digest("203.0.113.1"))
    expect(
      await getRequestFingerprint(
        eventFrom({ address: "203.0.113.1", method: "POST", path: "/login?next=/", headers: { "user-agent": "a" } }),
        { method: true, path: true, userAgent: true },
      ),
    ).toBe(await digest("203.0.113.1\nPOST\n/login\na"))
    expect(await getRequestFingerprint(request("a"))).toMatch(/^[0-9a-f]{64}$/)
  })

  test("the addresses of one IPv6 /64 have one fingerprint, as a key of rateLimit has", async () => {
    const of = (address: string) => getRequestFingerprint(request("a", address))
    expect(await of("2001:db8:1:2::1")).toBe(await of("2001:DB8:1:2:a:b:c:d"))
    expect(await of("2001:db8:1:2::1")).not.toBe(await of("2001:db8:1:3::1"))
    expect(await of("::ffff:203.0.113.1")).toBe(await of("203.0.113.1"))
  })

  test("is deterministic and differs by user agent only with userAgent: true", async () => {
    expect(await getRequestFingerprint(request("a"))).toBe(await getRequestFingerprint(request("a")))
    expect(await getRequestFingerprint(request("a"))).toBe(await getRequestFingerprint(request("b")))
    expect(await getRequestFingerprint(request("a"), { userAgent: true })).toBe(
      await getRequestFingerprint(request("a"), { userAgent: true }),
    )
    expect(await getRequestFingerprint(request("a"), { userAgent: true })).not.toBe(
      await getRequestFingerprint(request("b"), { userAgent: true }),
    )
    expect(await getRequestFingerprint(request("a"))).not.toBe(await getRequestFingerprint(request("a", "203.0.113.2")))
    expect(await getRequestFingerprint(request("a"), { ip: false, userAgent: true })).toBe(
      await getRequestFingerprint(request("a", "203.0.113.2"), { ip: false, userAgent: true }),
    )
  })
})
