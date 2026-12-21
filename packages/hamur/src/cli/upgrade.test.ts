import { describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { CliError } from "./types.ts"
import {
  dependencySpans,
  firstVersion,
  installedAgents,
  lowestVersion,
  overrideNotes,
  peerRaise,
  peerRanges,
  pickPackage,
  pickTarget,
  pickVersion,
  registryURL,
  rewriteRanges,
  unifiedDiff,
} from "./upgrade.ts"

describe("dependencySpans and rewriteRanges", () => {
  test("find the ranges of the dependency sections only, and a rewrite keeps tabs, key order and the rest of the file", () => {
    const text =
      '{\n\t"name": "a",\n\t"scripts": { "hamur": "hamur dev" },\n\t"devDependencies": {"hamur": "^1.1.0"},\n\t"dependencies": {\n\t\t"react": "^18.3.1",\n\t\t"x": "1"\n\t},\n\t"peerDependencies": { "hamur": "^1.0.0" },\n\t"files": ["a", {"b": [1, true, null]}]\n}\n'
    const spans = dependencySpans(text)
    expect(spans.map(({ section, name, range }) => [section, name, range])).toEqual([
      ["devDependencies", "hamur", "^1.1.0"],
      ["dependencies", "react", "^18.3.1"],
      ["dependencies", "x", "1"],
      ["peerDependencies", "hamur", "^1.0.0"],
    ])
    const next = rewriteRanges(text, [
      { span: spans[0]!, range: "^1.2.0" },
      { span: spans[1]!, range: "^19.3.0" },
    ])
    expect(next).toBe(text.replace('"hamur": "^1.1.0"', '"hamur": "^1.2.0"').replace('"^18.3.1"', '"^19.3.0"'))
  })

  test("a key with an escape is read as JSON reads it", () => {
    expect(dependencySpans('{"dependencies":{"a\\u0062":"1"}}')[0]!.name).toBe("ab")
  })
})

describe("lowestVersion and firstVersion", () => {
  test("read the lowest version of a range", () => {
    expect(lowestVersion("^18.3.1")).toBe("18.3.1")
    expect(lowestVersion("~5.1")).toBe("5.1.0")
    expect(lowestVersion(">=2 <3")).toBe("2.0.0")
    expect(lowestVersion("1.x")).toBe("1.0.0")
    expect(lowestVersion("^19 || ^18.2.0")).toBe("18.2.0")
    expect(lowestVersion("1.0.0-rc.1")).toBe("1.0.0-rc.1")
    for (const range of ["workspace:*", "latest", "*", "<3", "github:a/b", "1.0.0 - 2.0.0", "npm:react@18"])
      expect(lowestVersion(range)).toBeUndefined()
  })

  test("firstVersion pads the first version written", () => {
    expect(firstVersion("^19.3.0")).toBe("19.3.0")
    expect(firstVersion(">=19 <20")).toBe("19.0.0")
    expect(firstVersion("*")).toBeUndefined()
  })
})

test("unifiedDiff writes hunks with three lines of context and no line for the final newline", () => {
  const before = [
    "{",
    "  a: 1,",
    "  b: 2,",
    "  c: 3,",
    "  d: 4,",
    "  e: 5,",
    "  f: 6,",
    "  g: 7,",
    "  h: 8,",
    "  i: 9,",
    "  j: 10,",
    "  k: 11,",
    "}",
    "",
  ].join("\n")
  const after = before.replace("b: 2", "b: 20").replace("k: 11", "k: 110")
  expect(unifiedDiff("p.json", before, after)).toEqual([
    "--- p.json",
    "+++ p.json",
    "@@ -1,6 +1,6 @@",
    " {",
    "   a: 1,",
    "-  b: 2,",
    "+  b: 20,",
    "   c: 3,",
    "   d: 4,",
    "   e: 5,",
    "@@ -9,5 +9,5 @@",
    "   h: 8,",
    "   i: 9,",
    "   j: 10,",
    "-  k: 11,",
    "+  k: 110,",
    " }",
  ])
  expect(unifiedDiff("p.json", before, before)).toEqual([])
})

describe("registry answers", () => {
  const doc = {
    versions: { "1.1.0": {}, "1.2.0": {}, "2.0.0-rc.1": {} },
    "dist-tags": { latest: "1.2.0", next: "2.0.0-rc.1", bad: "x" },
  }

  test("pickTarget takes latest by default, a tag or an exact version", () => {
    expect(pickTarget(doc, undefined, "r")).toBe("1.2.0")
    expect(pickTarget(doc, "next", "r")).toBe("2.0.0-rc.1")
    expect(pickTarget(doc, "1.1.0", "r")).toBe("1.1.0")
  })

  test("pickTarget refuses an unknown version or tag and a tag that is not a version", () => {
    expect(() => pickTarget(doc, "9.9.9", "r")).toThrow(new CliError("HAMUR_E0117", 'hamur has no version "9.9.9"'))
    expect(() => pickTarget(doc, "beta", "r")).toThrow(new CliError("HAMUR_E0115", 'hamur has no tag "beta"'))
    const broken = { ...doc, "dist-tags": { latest: "1.2.0; rm -rf /" } }
    expect(() => pickTarget(broken, undefined, "r")).toThrow(
      new CliError("HAMUR_E0116", 'r answered the latest tag of hamur with "1.2.0; rm -rf /", which is not a version'),
    )
  })

  test("pickPackage takes the target when the package has it undeprecated, else the newest version that accepts it", () => {
    const has = (hamur: string, deprecated?: string) => ({
      peerDependencies: { hamur },
      ...(deprecated ? { deprecated } : {}),
    })
    const packument = {
      name: "@hamur/auth",
      "dist-tags": { latest: "0.1.0" },
      versions: { "0.0.7": has(">=0.0.8 <0.1.0"), "0.1.0": has("0.1.0") },
    }
    expect(pickPackage(packument, "@hamur/auth", "0.1.0")).toBe("0.1.0")
    expect(pickPackage(packument, "@hamur/auth", "0.0.9")).toBe("0.0.7")
    const withdrawn = { ...packument, versions: { ...packument.versions, "0.1.0": has("0.1.0", "broken") } }
    expect(pickPackage(withdrawn, "@hamur/auth", "0.1.0")).toBeUndefined()
  })

  test("peerRanges reads string ranges of the named package only", () => {
    expect(
      peerRanges({ name: "@hamur/adapter-react", peerDependencies: { react: "^19.3.0" } }, "@hamur/adapter-react"),
    ).toEqual({ react: "^19.3.0" })
    expect(peerRanges({ name: "@hamur/adapter-react" }, "@hamur/adapter-react")).toEqual({})
    expect(peerRanges({ name: "other", peerDependencies: {} }, "@hamur/adapter-react")).toBeUndefined()
    expect(
      peerRanges({ name: "@hamur/adapter-react", peerDependencies: { react: 19 } }, "@hamur/adapter-react"),
    ).toBeUndefined()
  })

  test("registryURL defaults to npm and refuses what is not http or https", () => {
    expect(registryURL({})).toEqual({ url: "https://registry.npmjs.org", shown: "https://registry.npmjs.org" })
    expect(registryURL({ npm_config_registry: "http://127.0.0.1:4873/" })).toEqual({
      url: "http://127.0.0.1:4873",
      shown: "http://127.0.0.1:4873",
    })
    expect(() => registryURL({ npm_config_registry: "file:///etc" })).toThrow(
      new CliError("HAMUR_E0112", 'npm_config_registry must be an http or https URL (got "file:///etc")'),
    )
  })
})

test("registryURL leaves user:password@ out of the URL it shows", () => {
  expect(registryURL({ npm_config_registry: "https://me:secret@registry.example/npm/" })).toEqual({
    url: "https://me:secret@registry.example/npm",
    shown: "https://registry.example/npm",
  })
  expect(() => registryURL({ npm_config_registry: "ftp://me:secret@registry.example" })).toThrow(
    new CliError("HAMUR_E0112", 'npm_config_registry must be an http or https URL (got "ftp://registry.example/")'),
  )
})

test("dependencySpans also reads optionalDependencies and peerDependencies", () => {
  const spans = dependencySpans(
    '{"optionalDependencies":{"@hamur/i18n":"^1.0.0"},"peerDependencies":{"hamur":"^1.0.0"},"overrides":{"hamur":"1.0.0"}}',
  )
  expect(spans.map(({ section, name }) => section + " " + name)).toEqual([
    "optionalDependencies @hamur/i18n",
    "peerDependencies hamur",
  ])
})

test("pickVersion takes the newest version whose hamur peer holds the target, past deprecated ones and prereleases", () => {
  const doc = {
    "dist-tags": { latest: "0.0.6" },
    versions: {
      "0.0.4": { peerDependencies: { hamur: ">=0.0.4 <0.1.0" } },
      "0.0.5": { peerDependencies: { hamur: ">=0.0.10 <0.1.0" } },
      "0.0.6": { peerDependencies: { hamur: ">=0.1.0 <0.2.0" } },
      "0.0.7": { peerDependencies: { hamur: ">=0.0.10 <0.1.0" }, deprecated: "broken" },
      "0.0.8-rc.1": { peerDependencies: { hamur: ">=0.0.10 <0.1.0" } },
    },
  }
  expect(pickVersion(doc, "@hamur/icon", "0.0.9")).toBe("0.0.4")
  expect(pickVersion(doc, "@hamur/icon", "0.0.10")).toBe("0.0.5")
  expect(pickVersion(doc, "@hamur/icon", "0.1.0")).toBe("0.0.6")
  expect(pickVersion(doc, "@hamur/icon", "0.2.0")).toBeUndefined()
  const next = {
    "dist-tags": { latest: "0.1.0-rc.1" },
    versions: { "0.1.0-rc.1": { peerDependencies: { hamur: "0.1.0-rc.1" } } },
  }
  expect(pickVersion(next, "@hamur/auth", "0.1.0-rc.1")).toBe("0.1.0-rc.1")
  expect(pickVersion(next, "@hamur/auth", "0.1.0")).toBeUndefined()
  const free = { "dist-tags": { latest: "0.0.2" }, versions: { "0.0.1": {}, "0.0.2": { peerDependencies: {} } } }
  expect(pickVersion(free, "@hamur/fumadocs", "9.0.0")).toBe("0.0.2")
})

test("peerRaise raises a range below the peer, leaves one that fits and never moves a library down", () => {
  expect(peerRaise("^18.3.1", "^19.3.0")).toBe("^19.3.0")
  expect(peerRaise("^19.4.0", "^19.3.0")).toBeUndefined()
  expect(peerRaise("^20.1.0", "^19")).toBe("check")
  expect(peerRaise("^17.0.0", "^18 || ^19")).toBe("check")
  expect(peerRaise("^18.2.0", "^18 || ^19")).toBeUndefined()
  expect(peerRaise("^1.0.0", ">=2.0.0 <2.0.0")).toBe("check")
  expect(peerRaise("latest", "^19.3.0")).toBe("check")
})

test("overrideNotes names each overrides, resolutions and pnpm.overrides key for a hamur package", () => {
  const manifest = {
    overrides: { hamur: "1.0.0", react: "19.0.0", "@hamur/ui-react": "0.7.0", foo: { "@hamur/i18n": "1.0.0" } },
    resolutions: { "**/@hamur/adapter-react": "1.0.0", hamurx: "1" },
    pnpm: { overrides: { "foo>hamur@^1": "1.0.0" } },
  }
  expect(overrideNotes(manifest)).toEqual([
    'overrides "hamur" is left as it is; check it',
    'overrides "@hamur/i18n" is left as it is; check it',
    'resolutions "**/@hamur/adapter-react" is left as it is; check it',
    'pnpm.overrides "foo>hamur@^1" is left as it is; check it',
  ])
})

describe("installedAgents", () => {
  const shim = join("node_modules", ".bin", "hamur.cmd")

  async function app(name: string, run: (root: string, bin: string) => Promise<void>): Promise<void> {
    const root = await mkdtemp(join(tmpdir(), "hamur-bin-"))
    try {
      const bin = join(root, "node_modules", ".bin", name)
      await mkdir(join(root, "node_modules", ".bin"), { recursive: true })
      await writeFile(bin, "")
      await run(root, bin)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }

  test.each(["hamur.cmd", "hamur.exe", "hamur"])("finds %s as a Windows install writes it", async (name) => {
    await app(name, async (root, bin) => {
      expect(await installedAgents(root, "win32", "cmd.exe")).toEqual(
        name === "hamur.cmd" ? ["cmd.exe", "/d", "/c", shim, "agents"] : [bin, "agents", root],
      )
    })
  })

  test("off Windows only the extensionless name is read", async () => {
    await app("hamur.cmd", async (root) => {
      expect(await installedAgents(root, "linux")).toBeUndefined()
    })
    await app("hamur", async (root, bin) => {
      expect(await installedAgents(root, "linux")).toEqual([bin, "agents", root])
    })
  })
})
