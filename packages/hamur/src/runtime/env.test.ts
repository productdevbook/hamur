import { afterEach, expect, test } from "bun:test"
import type { EnvEntry } from "../config/env.ts"
import { stringify } from "../shared/serialize.ts"
import { checkPublicEnv, EnvError, documentEnv, readEnv } from "./env.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const startsWithG = {
  "~standard": {
    version: 1 as const,
    vendor: "test",
    validate: (value: unknown) =>
      typeof value === "string" && value.startsWith("G-")
        ? { value }
        : { issues: [{ message: 'must start with "G-"' }] },
  },
}
const number = (raw: string | undefined) => {
  const value = Number(raw)
  if (raw === undefined || !Number.isInteger(value)) throw new Error("must be a number")
  return value
}

const ENTRIES: Record<string, EnvEntry> = {
  API_KEY: {},
  PORT: { schema: number, default: "3000" },
  GA_ID: { public: true, schema: startsWithG },
  OPTIONAL: { schema: (raw) => raw ?? null },
}
const NAMES = Object.keys(ENTRIES)

const failure = (source: Record<string, string | undefined>) => {
  try {
    readEnv(ENTRIES, NAMES, source)
  } catch (error) {
    expect(error).toBeInstanceOf(EnvError)
    return (error as Error).message
  }
  throw new Error("readEnv did not fail")
}

test("valid values come out of their schemas, a default replaces an unset value and an accepting schema takes undefined", () => {
  expect(readEnv(ENTRIES, NAMES, { API_KEY: "k", GA_ID: "G-1" })).toEqual({
    API_KEY: "k",
    PORT: 3000,
    GA_ID: "G-1",
    OPTIONAL: null,
  })
  expect(readEnv(ENTRIES, NAMES, { API_KEY: "k", GA_ID: "G-1", PORT: "80", OPTIONAL: "x" })).toEqual({
    API_KEY: "k",
    PORT: 80,
    GA_ID: "G-1",
    OPTIONAL: "x",
  })
})

test("every bad name is listed: unset is required, a public value is printed, a private one only by its length", () => {
  expect(failure({ PORT: "x", GA_ID: "UA-1" })).toBe(
    diagnostic(
      "HAMUR_E2004",
      [
        "Invalid environment variables:",
        "  API_KEY is required",
        "  PORT must be a number (got a value of 1 character)",
        '  GA_ID must start with "G-" (got "UA-1")',
      ].join("\n"),
    ),
  )
  expect(failure({ API_KEY: "k", PORT: "secret", GA_ID: "G-1" })).toBe(
    diagnostic("HAMUR_E2004", "Invalid environment variables:\n  PORT must be a number (got a value of 6 characters)"),
  )
})

test("a default does not replace an empty value", () => {
  expect(failure({ API_KEY: "k", GA_ID: "G-1", PORT: "1.5" })).toContain(
    "PORT must be a number (got a value of 3 characters)",
  )
  expect(readEnv({ EMPTY: { default: "d" } }, ["EMPTY"], { EMPTY: "" })).toEqual({ EMPTY: "" })
})

test("a schema that validates asynchronously is refused", () => {
  const async = {
    "~standard": { version: 1 as const, vendor: "test", validate: async (value: unknown) => ({ value }) },
  }
  expect(() => readEnv({ X: { public: true, schema: async } }, ["X"], { X: "1" })).toThrow(
    'X has a schema that validates asynchronously; an env schema must validate synchronously (got "1")',
  )
})

const realDocument = globalThis.document
afterEach(() => {
  ;(globalThis as { document?: unknown }).document = realDocument
})

test("documentEnv reads only the __hamur_env tag, with types the payload serializer keeps", () => {
  const at = new Date("2026-01-02T00:00:00.000Z")
  const tags: Record<string, string> = {
    __hamur_env: stringify({ GA_ID: "G-1", SINCE: at }, "env"),
    __hamur_payload: '["$P", "Unknown"',
  }
  ;(globalThis as { document?: unknown }).document = {
    getElementById: (id: string) => (id in tags ? { textContent: tags[id] } : null),
  }
  expect(documentEnv()).toEqual({ GA_ID: "G-1", SINCE: at })
  ;(globalThis as { document?: unknown }).document = { getElementById: () => null }
  expect(documentEnv()).toEqual({})
})

test("a private value that a schema's message repeats is redacted; a public one stays", () => {
  const json = (raw: string | undefined) => JSON.parse(raw!) as unknown
  const message = (() => {
    try {
      readEnv({ SA: { schema: json }, SHOWN: { public: true, schema: json } }, ["SA", "SHOWN"], {
        SA: "sk_live_SECRET",
        SHOWN: "nope_x",
      })
    } catch (error) {
      return (error as Error).message
    }
  })()!
  expect(message).not.toContain("sk_live_SECRET")
  expect(message).toContain("***")
  expect(message).toContain("SA ")
  expect(message).toContain("(got a value of 14 characters)")
  expect(message).toContain('(got "nope_x")')
  const quoted = 'a"b'
  expect(() =>
    readEnv(
      {
        Q: {
          schema: (raw) => {
            throw new Error(`bad ${JSON.stringify(raw)} and ${raw}`)
          },
        },
      },
      ["Q"],
      { Q: quoted },
    ),
  ).toThrow('Q bad "***" and *** (got a value of 3 characters)')
})

test("a public value the payload serializer refuses is a start failure naming its type", () => {
  class Money {}
  expect(() =>
    checkPublicEnv({ GA_ID: "G-1", PRICE: new Money(), MORE: new Money() }, ["GA_ID", "PRICE", "MORE"]),
  ).toThrow(
    "Invalid environment variables:\n  PRICE: a public value must be serializable by the payload serializer (got a Money)\n  MORE: a public value must be serializable by the payload serializer (got a Money)",
  )
  expect(() =>
    checkPublicEnv({ AT: new Date(0), TAGS: new Map([["a", 1]]), SITE: new URL("https://x.test") }, [
      "AT",
      "TAGS",
      "SITE",
    ]),
  ).not.toThrow()
})
