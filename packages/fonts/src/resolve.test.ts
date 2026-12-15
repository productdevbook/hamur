import { expect, test } from "bun:test"
import { createResolver } from "./resolve.ts"
import { resolveOptions } from "./options.ts"
import type { FontProvider } from "./types.ts"

const ctx = { rootDir: "/app", exists: () => false, load: async () => undefined }
const face = { src: [{ url: "https://x/a.woff2", format: "woff2" as const }], weight: "400" }

function provider(name: string, run: FontProvider["resolveFont"]): FontProvider {
  return { name, resolveFont: run }
}

test("a failing provider logs its line and the next of priority is asked", async () => {
  const asked: string[] = []
  const reports: string[] = []
  const resolver = createResolver({
    options: await resolveOptions({ priority: ["google", "bunny", "fontshare"], providers: { fontshare: false } }, ctx),
    builtIn: {
      google: provider("google", async () => {
        asked.push("google")
        throw new Error("fonts.googleapis.com answered 503")
      }),
      bunny: provider("bunny", async () => {
        asked.push("bunny")
        return { fonts: [face] }
      }),
      fontshare: provider("fontshare", async () => {
        asked.push("fontshare")
        return undefined
      }),
    },
    report: (problem) => reports.push(problem.error.text),
  })
  expect((await resolver.resolve("Inter"))!.faces).toEqual([face])
  expect(asked).toEqual(["google", "bunny"])
  expect(reports).toEqual(['Provider google failed for font "Inter": fonts.googleapis.com answered 503'])
})

test("every provider failing or empty is no provider found", async () => {
  const reports: string[] = []
  const resolver = createResolver({
    options: await resolveOptions({ priority: ["google", "bunny"] }, ctx),
    builtIn: {
      google: provider("google", async () => {
        throw new Error("boom")
      }),
      bunny: provider("bunny", async () => undefined),
    },
    report: (problem) => reports.push(problem.error.text),
  })
  expect(await resolver.resolve("Inter")).toBeUndefined()
  expect(reports).toEqual(['Provider google failed for font "Inter": boom', 'No provider found for font "Inter"'])
})

test("the adobe kit id reaches the provider as options.id and fetch is the resolver's", async () => {
  let seen: { id?: unknown; fetch?: unknown } = {}
  let called = 0
  const stub = (async () => {
    called++
    return new Response("")
  }) as unknown as typeof fetch
  const resolver = createResolver({
    options: await resolveOptions({ priority: ["adobe"], providers: { adobe: { options: { id: "abc1def" } } } }, ctx),
    builtIn: {
      adobe: provider("adobe", async (_family, options) => {
        seen = { id: options.options?.id, fetch: options.fetch }
        return undefined
      }),
    },
    report: () => {},
    fetch: stub,
  })
  await resolver.resolve("Proxima Nova")
  expect(seen.id).toBe("abc1def")
  await (seen.fetch as typeof fetch)("https://x.test/")
  expect(called).toBe(1)
})

test('provider: "none" asks no provider and logs nothing; a family\'s own provider, weights and glyphs reach it', async () => {
  const reports: string[] = []
  const seen: Array<{ weights: string[]; glyphs?: string }> = []
  const resolver = createResolver({
    options: await resolveOptions(
      {
        families: [
          { name: "Declared", provider: "none" },
          { name: "Mine", provider: "bunny", weights: ["100 900"], glyphs: "abc" },
        ],
      },
      ctx,
    ),
    builtIn: {
      bunny: provider("bunny", async (_family, options) => {
        seen.push({ weights: options.weights, ...(options.glyphs !== undefined ? { glyphs: options.glyphs } : {}) })
        return { fonts: [face] }
      }),
      local: provider("local", async () => {
        throw new Error("local was asked")
      }),
    },
    report: (problem) => reports.push(problem.error.text),
  })
  expect(await resolver.resolve("Declared")).toBeUndefined()
  expect((await resolver.resolve("Mine"))!.faces).toEqual([face])
  expect(seen).toEqual([{ weights: ["100 900"], glyphs: "abc" }])
  expect(reports).toEqual([])
})

test("the answer names the provider that gave it", async () => {
  const resolver = createResolver({
    options: await resolveOptions(
      {
        families: [
          { name: "A", provider: "bunny", glyphs: "a" },
          { name: "C", provider: "google", glyphs: "c" },
        ],
      },
      ctx,
    ),
    builtIn: {
      bunny: provider("bunny", async () => ({ fonts: [face] })),
      google: provider("google", async () => ({ fonts: [face] })),
    },
    report: () => {},
  })
  expect((await resolver.resolve("A"))!.provider).toBe("bunny")
  expect((await resolver.resolve("C"))!.provider).toBe("google")
})
