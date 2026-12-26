import { afterEach, beforeAll, describe, expect, mock, setSystemTime, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { mountStorage, unmountStorage, type HamurError } from "hamur/server"
import { DiagnosticError, diagnostic, sealFor } from "hamur/server/internal"
import { posix } from "../../../../tests/utils/paths.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { event, mockAuthTemplates } from "../../test/oauth.ts"
import { importsAuthName, sourceFiles } from "../build/single-use.ts"
import { HAMUR_E5103 } from "../diagnostics/HAMUR_E5103.ts"

mockAuthTemplates()
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
const { consumeAuthToken, createAuthToken } = await import("./token.ts")

const SPENT = [400, "Token expired or already used"] as const
const reason = (error: unknown) => [(error as HamurError).status, (error as Error).message] as const
const typeError = (error: unknown) =>
  [error instanceof DiagnosticError ? error.code : String(error), (error as DiagnosticError).text] as const
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: unknown) => error,
  )

describe("the session mount is checked at the first call", () => {
  test("no session mount throws the no-mount message", async () => {
    await unmountStorage("session")
    const error = await failure(consumeAuthToken(event("/verify"), "x", "verify-email"))
    expect((error as Error).message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5122",
          message:
            "@hamur/auth: consumeAuthToken needs the session storage mount for single-use tokens; set storage.session",
        },
        {},
      ),
    )
  })

  test("a driver without an atomic increment throws the refusal", async () => {
    mountStorage("session", { ...memoryDriver() })
    const error = await failure(consumeAuthToken(event("/verify"), "x", "verify-email"))
    expect((error as Error).message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: consumeAuthToken needs an atomic increment for single-use tokens; the "session" mount uses custom on the bun preset; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
  })
})

describe("a session mount that can drop a live count", () => {
  test("memory with max or maxBytes throws the refusal at the first call", async () => {
    for (const cap of [{ max: 1 }, { maxBytes: 1000 }]) {
      mountStorage("session", memoryDriver(cap))
      const error = await failure(consumeAuthToken(event("/verify"), "x", "verify-email"))
      expect((error as Error).message).toBe(
        diagnostic(HAMUR_E5103, {
          name: "consumeAuthToken",
          what: "tokens",
          reason: "uses memory with max or maxBytes, which can drop a count before its ttl",
        }),
      )
    }
  })
})

describe("createAuthToken and consumeAuthToken", () => {
  beforeAll(() => {
    mountStorage("session", memoryDriver())
  })
  afterEach(() => {
    setSystemTime()
  })

  test("a token consumes once and the second call fails", async () => {
    const token = await createAuthToken(event("/"), {
      purpose: "verify-email",
      data: { userId: "u1", email: "ada@example.com" },
    })
    expect(await consumeAuthToken(event("/verify"), token, "verify-email")).toEqual({
      userId: "u1",
      email: "ada@example.com",
    })
    expect(reason(await failure(consumeAuthToken(event("/verify"), token, "verify-email")))).toEqual(SPENT)
  })

  test("an expired token fails, one second after its ttl on a fake clock", async () => {
    const start = Date.now()
    setSystemTime(new Date(start))
    const token = await createAuthToken(event("/"), { purpose: "magic-link", data: "u1", ttl: 60 })
    setSystemTime(new Date(start + 61_000))
    expect(reason(await failure(consumeAuthToken(event("/login"), token, "magic-link")))).toEqual(SPENT)
  })

  test("the default ttl is 900 seconds", async () => {
    const start = Date.now()
    setSystemTime(new Date(start))
    const kept = await createAuthToken(event("/"), { purpose: "magic-link", data: "u1" })
    const late = await createAuthToken(event("/"), { purpose: "magic-link", data: "u2" })
    setSystemTime(new Date(start + 899_000))
    expect(await consumeAuthToken<string>(event("/login"), kept, "magic-link")).toBe("u1")
    setSystemTime(new Date(start + 901_000))
    expect(reason(await failure(consumeAuthToken(event("/login"), late, "magic-link")))).toEqual(SPENT)
  })

  test("a verify-email token fails for magic-link, and still opens for verify-email", async () => {
    const token = await createAuthToken(event("/"), { purpose: "verify-email", data: { userId: "u1" } })
    expect(reason(await failure(consumeAuthToken(event("/login"), token, "magic-link")))).toEqual(SPENT)
    expect(await consumeAuthToken(event("/verify"), token, "verify-email")).toEqual({ userId: "u1" })
  })

  test("two racing consumes on one memory mount give one success", async () => {
    const token = await createAuthToken(event("/"), { purpose: "magic-link", data: { userId: "u1" } })
    const results = await Promise.allSettled([
      consumeAuthToken(event("/login"), token, "magic-link"),
      consumeAuthToken(event("/login"), token, "magic-link"),
    ])
    expect(
      results
        .filter((result) => result.status === "fulfilled")
        .map((result) => (result as PromiseFulfilledResult<unknown>).value),
    ).toEqual([{ userId: "u1" }])
    const rejected = results.filter((result): result is PromiseRejectedResult => result.status === "rejected")
    expect(rejected.map((result) => reason(result.reason))).toEqual([SPENT])
  })

  test("the bound email and user id cannot be swapped: a token changed in any character fails", async () => {
    const token = await createAuthToken(event("/"), {
      purpose: "verify-email",
      data: { userId: "u1", email: "ada@example.com" },
    })
    const at = token.length - 10
    const changed = token.slice(0, at) + (token[at] === "A" ? "B" : "A") + token.slice(at + 1)
    expect(reason(await failure(consumeAuthToken(event("/verify"), changed, "verify-email")))).toEqual(SPENT)
    expect(await consumeAuthToken(event("/verify"), token, "verify-email")).toEqual({
      userId: "u1",
      email: "ada@example.com",
    })
  })

  test("a malformed token, a token of another Hamur seal and a value of the right purpose without an id fail with the same answer", async () => {
    const foreign = await sealFor(
      { id: crypto.randomUUID(), ttl: 60, data: "u1" },
      { purpose: "hamur-webauthn", ttl: 60 },
    )
    const idless = await sealFor({ data: "u1" }, { purpose: "hamur-auth-token:magic-link", ttl: 60 })
    for (const token of ["", "x", "2.a.b.c", foreign, idless, 1 as unknown as string]) {
      expect(reason(await failure(consumeAuthToken(event("/login"), token, "magic-link")))).toEqual(SPENT)
    }
  })

  test("a bad purpose or ttl is the app's error, HAMUR_E5110", async () => {
    expect(typeError(await failure(createAuthToken(event("/"), { purpose: "", data: 1 })))).toEqual([
      "HAMUR_E5110",
      'createAuthToken purpose must be 1 to 111 visible ASCII characters (got "")',
    ])
    expect(typeError(await failure(createAuthToken(event("/"), { purpose: "x".repeat(112), data: 1 })))[0]).toBe(
      "HAMUR_E5110",
    )
    expect(typeError(await failure(createAuthToken(event("/"), { purpose: "magic link", data: 1 })))[0]).toBe(
      "HAMUR_E5110",
    )
    expect(typeError(await failure(createAuthToken(event("/"), { purpose: "magic-link", data: 1, ttl: 1.5 })))).toEqual(
      ["HAMUR_E5110", "createAuthToken ttl must be a positive integer of seconds (got 1.5)"],
    )
    expect(typeError(await failure(createAuthToken(event("/"), { purpose: "magic-link", data: 1, ttl: 0 })))[0]).toBe(
      "HAMUR_E5110",
    )
    expect(typeError(await failure(consumeAuthToken(event("/"), "x", undefined as unknown as string)))).toEqual([
      "HAMUR_E5110",
      "consumeAuthToken purpose must be 1 to 111 visible ASCII characters (got undefined)",
    ])
  })
})

test("the build reads a value import of consumeAuthToken from @hamur/auth/server, not a type import or another name", () => {
  expect(importsAuthName("consumeAuthToken", `import { consumeAuthToken } from "@hamur/auth/server";`)).toBe(true)
  expect(
    importsAuthName(
      "consumeAuthToken",
      `import {\n  createAuthToken,\n  consumeAuthToken as consume,\n} from '@hamur/auth/server';`,
    ),
  ).toBe(true)
  expect(
    importsAuthName(
      "consumeAuthToken",
      `import * as auth from "@hamur/auth/server";\nawait auth.consumeAuthToken(event, token, "x");`,
    ),
  ).toBe(true)
  expect(importsAuthName("consumeAuthToken", `import { createAuthToken } from "@hamur/auth/server";`)).toBe(false)
  expect(importsAuthName("consumeAuthToken", `import type { consumeAuthToken } from "@hamur/auth/server";`)).toBe(false)
  expect(importsAuthName("consumeAuthToken", `import { type consumeAuthToken } from "@hamur/auth/server";`)).toBe(false)
  expect(importsAuthName("consumeAuthToken", `import { consumeAuthToken } from "./mine.ts";`)).toBe(false)
})

test("an import in a comment or a string is not an import", () => {
  expect(
    importsAuthName("consumeAuthToken", `// import { consumeAuthToken } from "@hamur/auth/server";\nexport {};`),
  ).toBe(false)
  expect(
    importsAuthName("consumeAuthToken", `/*\nimport { consumeAuthToken } from "@hamur/auth/server";\n*/\nexport {};`),
  ).toBe(false)
  expect(
    importsAuthName("consumeAuthToken", `const example = 'import { consumeAuthToken } from "@hamur/auth/server"';`),
  ).toBe(false)
  expect(
    importsAuthName("consumeAuthToken", 'const example = `import { consumeAuthToken } from "@hamur/auth/server"`;'),
  ).toBe(false)
  expect(
    importsAuthName(
      "consumeAuthToken",
      `// a note\nimport { consumeAuthToken } from "@hamur/auth/server"; // used below`,
    ),
  ).toBe(true)
})

test("the scan is not fooled by a regex literal or a template expression before the import", () => {
  const line = `import { consumeAuthToken } from "@hamur/auth/server";`
  expect(importsAuthName("consumeAuthToken", `const re = /["']/;\n${line}`)).toBe(true)
  expect(importsAuthName("consumeAuthToken", `const re = /\`/g;\n${line}`)).toBe(true)
  expect(importsAuthName("consumeAuthToken", 'const label = `a ${"}"} b ${`c ${1}`}`;\n' + line)).toBe(true)
  expect(
    importsAuthName("consumeAuthToken", 'const label = `${1} import { consumeAuthToken } from "@hamur/auth/server"`;'),
  ).toBe(false)
  expect(
    importsAuthName("consumeAuthToken", `const re = /["']/;\nimport { createAuthToken } from "@hamur/auth/server";`),
  ).toBe(false)
})

test("a renamed, default-plus-named or tsx import still counts", () => {
  expect(
    importsAuthName(
      "consumeAuthToken",
      `import { consumeAuthToken as c } from '@hamur/auth/server';\nawait c(event, "t", "x");`,
    ),
  ).toBe(true)
  expect(
    importsAuthName("consumeAuthToken", `import server, { consumeAuthToken as c } from "@hamur/auth/server";`),
  ).toBe(true)
  expect(
    importsAuthName(
      "consumeAuthToken",
      `import { consumeAuthToken as c } from "@hamur/auth/server";\nexport default () => <div />;`,
      "tsx",
    ),
  ).toBe(true)
})

test("the scan skips test files, declaration files, node_modules and dot folders", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-auth-scan-"))
  try {
    const line = `import { consumeAuthToken } from "@hamur/auth/server";\n`
    await mkdir(join(dir, "lib"), { recursive: true })
    await mkdir(join(dir, "node_modules/x"), { recursive: true })
    await mkdir(join(dir, ".cache"), { recursive: true })
    for (const name of [
      "tokens.test.ts",
      "tokens.spec.ts",
      "types.d.ts",
      "types.d.mts",
      "node_modules/x/index.ts",
      ".cache/a.ts",
      "notes.md",
      "lib/link.ts",
      "index.ts",
    ])
      await writeFile(join(dir, name), line)
    expect(
      sourceFiles(dir)
        .map((file) => posix(file.slice(dir.length + 1)))
        .sort(),
    ).toEqual(["index.ts", "lib/link.ts"])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
