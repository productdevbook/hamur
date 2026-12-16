import { afterEach, expect, test } from "bun:test"
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const TIMEOUT = 60_000
const BIN = join(import.meta.dir, "../../../packages/hamur/bin/hamur.ts")
const roots: string[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function copy(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-fixture-i18n-extract-"))
  roots.push(root)
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

async function hamur(root: string, ...args: string[]): Promise<{ code: number; out: string[]; err: string }> {
  const child = Bun.spawn([process.execPath, BIN, "i18n", ...args, root], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  return { code, out: out.trim().split("\n"), err: err.trim() }
}

test(
  "--check lists the missing and the unused key with their place and exits 1; extract and extract --prune bring it to 0",
  async () => {
    const root = await copy()
    const en = join(root, "locales/en.json")
    const before = await readFile(en, "utf8")

    const checked = await hamur(root, "extract", "--check")
    expect(checked.out).toEqual([
      "missing  home.cta  app/pages/index.tsx:8",
      "unused  old.title  locales/en.json",
      "1 missing, 1 unused, 0 dynamic",
    ])
    expect(checked.code).toBe(1)
    expect(await readFile(en, "utf8")).toBe(before)

    const extracted = await hamur(root, "extract")
    expect(extracted.code).toBe(0)
    expect(await readFile(en, "utf8")).toBe(
      '{\n    "home": {\n        "title": "Home",\n        "cta": "home.cta"\n    },\n    "api": {\n        "hello": "Hello"\n    },\n    "old": {\n        "title": "Old"\n    }\n}\n',
    )
    expect((await hamur(root, "extract", "--check")).out).toEqual([
      "unused  old.title  locales/en.json",
      "0 missing, 1 unused, 0 dynamic",
    ])

    expect((await hamur(root, "extract", "--prune")).code).toBe(0)
    expect(await readFile(en, "utf8")).toBe(
      '{\n    "home": {\n        "title": "Home",\n        "cta": "home.cta"\n    },\n    "api": {\n        "hello": "Hello"\n    }\n}\n',
    )
    const clean = await hamur(root, "extract", "--check")
    expect({ code: clean.code, out: clean.out }).toEqual({ code: 0, out: ["0 missing, 0 unused, 0 dynamic"] })
    expect(clean.err).toBe(
      "[hamur] " +
        diagnostic(
          { code: "HAMUR_W5830", message: "i18n: locales/fr.json lacks 1 key of the default locale: home.cta" },
          {},
        ),
    )
  },
  TIMEOUT,
)

test(
  "--prune removes an unused key from every locale file of the app and the objects it leaves empty",
  async () => {
    const root = await copy()
    const fr = join(root, "locales/fr.json")
    await writeFile(
      fr,
      '{\n  "home": { "title": "Accueil" },\n  "api": { "hello": "Bonjour" },\n  "gone": { "deep": { "key": "x" } }\n}',
    )
    const found = await hamur(root, "extract", "--check")
    expect(found.out).toContain("unused  gone.deep.key  locales/fr.json")
    expect((await hamur(root, "extract", "--prune")).code).toBe(0)
    expect(JSON.parse(await readFile(fr, "utf8"))).toEqual({ home: { title: "Accueil" }, api: { hello: "Bonjour" } })
    expect((await readFile(fr, "utf8")).endsWith("\n")).toBe(false)
  },
  TIMEOUT,
)

test(
  "a dynamic key is listed, hides the unused keys and makes --prune exit 1 without writing",
  async () => {
    const root = await copy()
    await writeFile(
      join(root, "app/pages/x.tsx"),
      'import { useI18n } from "@hamur/i18n/react";\n\nconst { t } = useI18n();\nexport default () => t(key);\n',
    )
    const en = join(root, "locales/en.json")
    const before = await readFile(en, "utf8")
    const checked = await hamur(root, "extract", "--check")
    expect(checked.out).toEqual([
      "missing  home.cta  app/pages/index.tsx:8",
      "dynamic  app/pages/x.tsx:4",
      "1 missing, 1 dynamic; unused not reported: 1 dynamic key",
    ])
    expect(checked.code).toBe(1)
    const pruned = await hamur(root, "extract", "--prune")
    expect(pruned.code).toBe(1)
    expect(pruned.err).toContain("--prune needs every key to be static; fix the dynamic keys above")
    expect(await readFile(en, "utf8")).toBe(before)
  },
  TIMEOUT,
)

test(
  "--check with --prune, another subcommand and a locale file that is not JSON fail",
  async () => {
    const root = await copy()
    const both = await hamur(root, "extract", "--check", "--prune")
    expect(both.code).toBe(1)
    expect(both.err).toContain("--check and --prune cannot be used together")
    const other = await hamur(root, "sync")
    expect(other.code).toBe(2)
    expect(other.err).toContain('Unknown command "hamur i18n sync"; use extract')
    await writeFile(join(root, "locales/en.json"), "{ nope")
    const broken = await hamur(root, "extract")
    expect(broken.code).toBe(1)
    expect(broken.err).toContain("locales/en.json: HAMUR_E5812 invalid JSON")
  },
  TIMEOUT,
)

test(
  "without @hamur/i18n in the modules the command names the package",
  async () => {
    const root = await copy()
    await writeFile(
      join(root, "hamur.config.ts"),
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "react" }));\n',
    )
    await rm(join(root, "node_modules/@hamur/i18n"), { force: true })
    const result = await hamur(root, "extract")
    expect(result.code).toBe(1)
    expect(result.err).toContain("hamur i18n needs @hamur/i18n (bun add @hamur/i18n, then add its call to use)")
  },
  TIMEOUT,
)
