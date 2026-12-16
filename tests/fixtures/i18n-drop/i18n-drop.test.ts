import { afterAll, describe, expect, spyOn, test } from "bun:test"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import i18n from "../../../packages/i18n/src/index.ts"

const open: Fixture[] = []
afterAll(() => Promise.all(open.map((fixture) => fixture.close())))

const USED = ["HOME_TITLE", "HOME_BODY", "HOME_CTA"]
const STATUS = ["STATUS_OK", "STATUS_FAIL"]

async function build(prepare?: (root: string) => Promise<void>, config?: Record<string, unknown>) {
  const log = spyOn(console, "log").mockImplementation(() => {})
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const fixture = await buildFixture("i18n-drop", {
      ...(prepare ? { prepare } : {}),
      ...(config ? { config: config as never } : {}),
    })
    open.push(fixture)
    const lines = [...log.mock.calls, ...warn.mock.calls].map((call) => String(call[0]))
    return { fixture, lines }
  } finally {
    log.mockRestore()
    warn.mockRestore()
  }
}

async function clientJs(fixture: Fixture): Promise<string> {
  const dir = join(fixture.root, ".output/public")
  const texts: string[] = []
  for (const name of await readdir(dir, { recursive: true }))
    if (name.endsWith(".js")) texts.push(await readFile(join(dir, name), "utf8"))
  return texts.join("\n")
}

const marked = (text: string, locale: string) =>
  [
    ...new Set(
      [...text.matchAll(new RegExp("\\[" + locale.toUpperCase() + ":([A-Z0-9_]+)\\]", "g"))].map((found) => found[1]!),
    ),
  ].sort()

describe("dropUnusedKeys", () => {
  test("the client chunks hold the 3 messages the page names, the build prints the count, the server keeps all", async () => {
    const { fixture, lines } = await build()
    const text = await clientJs(fixture)
    expect(marked(text, "fr")).toEqual([...USED].sort())
    expect(marked(text, "en")).toEqual([...USED].sort())
    expect(lines).toContain("[hamur] i18n: dropped 197 of 200 keys")
    const html = await fixture.html("/fr")
    expect(html).toContain("[FR:HOME_TITLE]")
    const server = await readFile(join(fixture.root, ".output/server/index.mjs"), "utf8").catch(() => "")
    const chunks = await readdir(join(fixture.root, ".output/server"), { recursive: true })
    let all = server
    for (const name of chunks)
      if (name.endsWith(".mjs") || name.endsWith(".js"))
        all += await readFile(join(fixture.root, ".output/server", name), "utf8")
    expect(marked(all, "fr")).toHaveLength(200)
  })

  test("keepKeys adds the keys its glob matches", async () => {
    const { fixture, lines } = await build(undefined, { use: [i18n({ keepKeys: ["status.*"] })] })
    expect(marked(await clientJs(fixture), "fr")).toEqual([...USED, ...STATUS].sort())
    expect(lines).toContain("[hamur] i18n: dropped 195 of 200 keys")
  })

  test("a non-literal key in client code turns the option off with one warning naming file and line", async () => {
    const { fixture, lines } = await build(async (root) => {
      await mkdir(join(root, "app/components"), { recursive: true })
      await writeFile(
        join(root, "app/components/Status.tsx"),
        'import { useI18n } from "@hamur/i18n/react";\n\nexport function Status({ name }: { name: string }) {\n  const { t } = useI18n();\n  return <b>{t(name)}</b>;\n}\n',
      )
      await writeFile(
        join(root, "app/pages/status.tsx"),
        'import { Status } from "../components/Status";\n\nexport default function StatusPage() {\n  return <Status name="status.ok" />;\n}\n',
      )
    })
    expect(lines.filter((line) => line.includes("dynamic message key"))).toEqual([
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W5831",
            message:
              "i18n: app/components/Status.tsx:5 uses a dynamic message key, so dropUnusedKeys is off for this build",
          },
          {},
        ),
    ])
    expect(lines.some((line) => line.includes("dropped"))).toBe(false)
    expect(marked(await clientJs(fixture), "fr")).toHaveLength(200)
  })
})
