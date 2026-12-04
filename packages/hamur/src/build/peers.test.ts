import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { reportVersionWarnings, versionWarnings } from "./peers.ts"
import { diagnostic } from "../shared/diagnostics.ts"

const roots: string[] = []
afterEach(() => Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true }))))

async function app(
  installed: Record<string, string>,
  dependencies: Record<string, string>,
  peers: Record<string, Record<string, string>> = {},
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-peers-"))
  roots.push(root)
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", dependencies }))
  for (const [name, version] of Object.entries(installed)) {
    await mkdir(join(root, "node_modules", name), { recursive: true })
    await writeFile(
      join(root, "node_modules", name, "package.json"),
      JSON.stringify({ name, version, ...(peers[name] ? { peerDependencies: peers[name] } : {}) }),
    )
  }
  return root
}

test("versionWarnings names a listed @hamur/* package whose major.minor differs from hamur's", async () => {
  const root = await app(
    { hamur: "1.2.0", "@hamur/adapter-react": "1.1.0", "@hamur/i18n": "1.2.0" },
    { hamur: "^1.2.0", "@hamur/adapter-react": "^1.1.0", "@hamur/i18n": "^1.2.0" },
  )
  expect(versionWarnings(root)).toEqual([
    diagnostic("HAMUR_W1184", "@hamur/adapter-react 1.1.0 and hamur 1.2.0 are out of step; run hamur upgrade"),
  ])
})

test("versionWarnings leaves a UI kit package of another version alone", async () => {
  const root = await app(
    { hamur: "0.0.1", "@hamur/adapter-react": "0.0.1", "@hamur/react": "0.3.0" },
    { hamur: "^0.0.1", "@hamur/adapter-react": "^0.0.1", "@hamur/react": "^0.3.0" },
  )
  expect(versionWarnings(root)).toEqual([])
})

test("versionWarnings is empty for a patch difference, a package the app does not list and an app without package.json", async () => {
  expect(
    versionWarnings(
      await app(
        { hamur: "1.2.0", "@hamur/adapter-react": "1.2.1" },
        { hamur: "^1.2.0", "@hamur/adapter-react": "^1.2.1" },
      ),
    ),
  ).toEqual([])
  expect(versionWarnings(await app({ hamur: "1.2.0", "@hamur/adapter-react": "1.1.0" }, { hamur: "^1.2.0" }))).toEqual(
    [],
  )
  const bare = await mkdtemp(join(tmpdir(), "hamur-peers-"))
  roots.push(bare)
  expect(versionWarnings(bare)).toEqual([])
})

const reactAdapter = { hamur: "1.2.0", "@hamur/adapter-react": "1.2.0", react: "18.3.1" }
const listed = { hamur: "^1.2.0", "@hamur/adapter-react": "^1.2.0" }

test("versionWarnings names a peer the installed version does not satisfy", async () => {
  const root = await app(reactAdapter, listed, { "@hamur/adapter-react": { react: "^19.3.0" } })
  expect(versionWarnings(root)).toEqual([
    diagnostic("HAMUR_W1183", "@hamur/adapter-react 1.2.0 needs react ^19.3.0; found 18.3.1"),
  ])
})

test("versionWarnings is empty when the peer is satisfied, not installed, or a pre-release below the range", async () => {
  expect(
    versionWarnings(
      await app({ ...reactAdapter, react: "19.3.1" }, listed, { "@hamur/adapter-react": { react: "^19.3.0" } }),
    ),
  ).toEqual([])
  const { react: _, ...withoutReact } = reactAdapter
  expect(versionWarnings(await app(withoutReact, listed, { "@hamur/adapter-react": { react: "^19.3.0" } }))).toEqual([])
  expect(
    versionWarnings(
      await app({ ...reactAdapter, react: "19.3.0-rc.1" }, listed, { "@hamur/adapter-react": { react: "^19.3.0" } }),
    ),
  ).toHaveLength(1)
})

test("versionWarnings reads hamur as a peer of an @hamur/* package", async () => {
  const root = await app(
    { hamur: "1.1.5", "@hamur/i18n": "1.1.0" },
    { hamur: "^1.1.5", "@hamur/i18n": "^1.1.0" },
    { "@hamur/i18n": { hamur: "^1.2.0" } },
  )
  expect(versionWarnings(root)).toEqual([
    diagnostic("HAMUR_W1183", "@hamur/i18n 1.1.0 needs hamur ^1.2.0; found 1.1.5"),
  ])
})

test("reportVersionWarnings warns once for a root, however often the build context starts again", async () => {
  const root = await app(reactAdapter, listed, { "@hamur/adapter-react": { react: "^19.3.0" } })
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    reportVersionWarnings(root)
    reportVersionWarnings(root)
    const lines = warn.mock.calls.filter((call) => String(call[0]).includes("needs react ^19.3.0; found 18.3.1"))
    expect(lines).toHaveLength(1)
  } finally {
    warn.mockRestore()
  }
})

test("reportVersionWarnings prints nothing for matching versions", async () => {
  const root = await app({ ...reactAdapter, react: "19.3.0" }, listed, { "@hamur/adapter-react": { react: "^19.3.0" } })
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    reportVersionWarnings(root)
    expect(warn).not.toHaveBeenCalled()
  } finally {
    warn.mockRestore()
  }
})
