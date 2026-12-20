import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { reportVersionWarnings, versionWarnings } from "./peers.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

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

const outOfStep = (name: string, version: string, core: string, range: string) =>
  diagnostic(
    "HAMUR_W1184",
    `${name} ${version} and hamur ${core} are out of step (it accepts hamur ${range}); run hamur upgrade`,
  )

test("versionWarnings names a listed @hamur/* package whose hamur peer range does not hold the installed hamur", async () => {
  const adapter = (core: string) =>
    app(
      { hamur: core, "@hamur/adapter-react": "0.0.4" },
      { hamur: `^${core}`, "@hamur/adapter-react": "^0.0.4" },
      { "@hamur/adapter-react": { hamur: ">=0.0.4 <0.1.0" } },
    )
  expect(versionWarnings(await adapter("0.1.0"))).toEqual([
    outOfStep("@hamur/adapter-react", "0.0.4", "0.1.0", ">=0.0.4 <0.1.0"),
  ])
  expect(versionWarnings(await adapter("0.0.9"))).toEqual([])
})

test("a package released at hamur's version is out of step with any other hamur", async () => {
  const auth = (core: string) =>
    app(
      { hamur: core, "@hamur/auth": "0.0.9" },
      { hamur: `^${core}`, "@hamur/auth": "^0.0.9" },
      { "@hamur/auth": { hamur: "0.0.9" } },
    )
  expect(versionWarnings(await auth("0.0.10"))).toEqual([outOfStep("@hamur/auth", "0.0.9", "0.0.10", "0.0.9")])
  expect(versionWarnings(await auth("0.0.9"))).toEqual([])
})

test("a package without a hamur peer is never out of step, and one with a ^ peer of an earlier release is read the same way", async () => {
  expect(
    versionWarnings(
      await app(
        { hamur: "0.4.0", "@hamur/fumadocs": "0.0.1" },
        { hamur: "^0.4.0", "@hamur/fumadocs": "^0.0.1" },
        { "@hamur/fumadocs": { react: "^19.0.0" } },
      ),
    ),
  ).toEqual([])
  expect(
    versionWarnings(
      await app(
        { hamur: "0.0.4", "@hamur/icon": "0.0.3" },
        { hamur: "^0.0.4", "@hamur/icon": "^0.0.3" },
        { "@hamur/icon": { hamur: "^0.0.3" } },
      ),
    ),
  ).toEqual([outOfStep("@hamur/icon", "0.0.3", "0.0.4", "^0.0.3")])
})

test("versionWarnings leaves a UI library of another version alone", async () => {
  const root = await app(
    { hamur: "0.0.1", "@hamur/adapter-react": "0.0.1", "@hamur/ui-react": "0.7.0" },
    { hamur: "^0.0.1", "@hamur/adapter-react": "^0.0.1", "@hamur/ui-react": "^0.7.0" },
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

test("versionWarnings reads hamur as a peer of an @hamur/* package, with the out-of-step line and no peer line", async () => {
  const root = await app(
    { hamur: "1.1.5", "@hamur/i18n": "1.1.0" },
    { hamur: "^1.1.5", "@hamur/i18n": "^1.1.0" },
    { "@hamur/i18n": { hamur: "^1.2.0" } },
  )
  expect(versionWarnings(root)).toEqual([outOfStep("@hamur/i18n", "1.1.0", "1.1.5", "^1.2.0")])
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
