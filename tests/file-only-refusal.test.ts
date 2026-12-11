import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, setBuildLogLevel, type LogRecord } from "../packages/hamur/src/log/index.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { serverCode } from "./utils/file-only.ts"

const DRAFT_ROUTE = `import { defineHandler, useDraftMode } from "hamur/server"

export const draft = defineHandler({
  route: "/api/draft",
  method: "GET",
  handler(_, { event }) {
    useDraftMode(event).enable()
    return "on"
  },
})
`

const URLS = [
  "/docs/unknown",
  "/shop/unknown",
  "/team/unknown",
  "/area/a/unknown",
  "/area/unknown/x",
  "/docs/intro",
  "/shop/1",
  "/team/1",
  "/area/a",
  "/area/a/x",
]

interface Built {
  fixture: Fixture
  report: { routes: Array<{ path: string; serverModule: boolean }> }
  code: string
  debug: string[]
}

let trimmed: Built
let whole: Built

async function built(draft: boolean): Promise<Built> {
  const records: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void records.push(record) })
  const level = setBuildLogLevel("debug")
  try {
    const fixture = await buildFixture("file-only-refusal", {
      preset: "bun",
      serve: "bun",
      prepare: draft
        ? async (root) => {
            await mkdir(join(root, "server"), { recursive: true })
            await Bun.write(join(root, "server/draft.ts"), DRAFT_ROUTE)
            await Bun.write(join(root, "server/index.ts"), `export { draft } from "./draft.ts"\n`)
          }
        : undefined,
    })
    return {
      fixture,
      report: await Bun.file(join(fixture.root, ".output/report.json")).json(),
      code: await serverCode(fixture.root),
      debug: records.filter((record) => record.level === "debug").flatMap((record) => record.msg.split("\n")),
    }
  } finally {
    setBuildLogLevel(level)
    remove()
  }
}

beforeAll(async () => {
  trimmed = await built(false)
  whole = await built(true)
}, 300_000)

afterAll(async () => {
  await trimmed?.fixture.close()
  await whole?.fixture.close()
})

const serverModules = ({ report }: Built) =>
  Object.fromEntries(report.routes.map((route) => [route.path, route.serverModule]))

test("a dynamicParams = false page whose files add nothing to the 404 leaves the server bundle; one with meta or load headers stays, and so does the page above an inert one", () => {
  expect(serverModules(trimmed)).toMatchObject({
    "/docs/:name": false,
    "/area/:section/:item": false,
    "/shop/:id": true,
    "/team/:id": true,
    "/area/:section": true,
  })
  expect(Object.values(serverModules(whole)).every(Boolean)).toBe(true)
  expect(trimmed.code).not.toContain("refusal-docs-page-marker")
  expect(trimmed.code).not.toContain("refusal-item-page-marker")
  expect(trimmed.code).toContain("refusal-not-found-marker")
  expect(whole.code).toContain("refusal-docs-page-marker")
  expect(trimmed.debug).toEqual(
    expect.arrayContaining([
      "  /area/:section: a 404 of an unlisted param below it renders it",
      "  /shop/:id: a 404 of an unlisted param renders it: its page file exports meta",
      "  /team/:id: a 404 of an unlisted param renders it: its load file exports headers",
    ]),
  )
})

/** The answer with the build id, the hashed asset names and the payload's `loadedAt` time replaced, without `date`, and without a file's `etag`, a hash of the bytes the names change. */
async function answerOf({ fixture }: Built, path: string) {
  const { buildId } = await Bun.file(join(fixture.root, ".output/public/_version.json")).json()
  const normal = (text: string) =>
    text
      .replaceAll(buildId, "<build>")
      .replace(/\/_hamur\/[0-9a-f]{16}\.(m?js|css)\b/g, "/_hamur/<hash>.$1")
      .replace(/"loadedAt":\d+/g, '"loadedAt":0')
  const answer = await fixture.fetch(path, { headers: { accept: "text/html", "accept-encoding": "identity" } })
  return {
    path,
    status: answer.status,
    headers: [...answer.headers]
      .filter(([name]) => name !== "date" && name !== "etag")
      .map(([name, value]) => [name, normal(value)]),
    body: normal(await answer.text()),
  }
}

test("each unlisted and listed URL answers the same status, headers and body with and without the trim", async () => {
  for (const path of URLS) {
    const [left, right] = [await answerOf(trimmed, path), await answerOf(whole, path)]
    expect(left).toEqual(right)
    expect([path, left.status]).toEqual([path, path.includes("unknown") ? 404 : 200])
  }
  const docs = await answerOf(trimmed, "/docs/unknown")
  expect(docs.body).toContain("refusal-layout-marker")
  expect(docs.body).toContain("refusal-not-found-marker 404 Page Not Found: /docs/unknown")
  const item = await answerOf(trimmed, "/area/a/unknown")
  expect(item.body).toContain("refusal-area-page-marker Area")
  expect((await answerOf(trimmed, "/team/unknown")).headers).toContainEqual(["x-team", "team"])
})
