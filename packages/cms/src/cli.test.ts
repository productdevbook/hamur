import { Database } from "bun:sqlite"
import { afterEach, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { loadRows } from "../../hamur/src/cli/diagnostic.ts"
import { failureText } from "../../hamur/src/cli/output.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"

const PACKAGES = join(import.meta.dir, "../..")
const BIN = join(PACKAGES, "hamur/bin/hamur.ts")
const TIMEOUT = 120_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function hamur(...args: string[]) {
  const proc = Bun.spawn([process.execPath, BIN, ...args, "--format", "text"], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { out: out.trim(), err: err.trim(), code }
}

const config = (framework: string, calls: string[]) => {
  const imports = calls
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  return `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
export default defineConfig(() => ({ framework: "${framework}", use: [${calls.map((name) => `${name}(${name === "db" ? '{ connections: { default: { connector: "bun-sqlite", path: ".data/site.sqlite" } } }' : ""})`).join(", ")}] }))`
}

async function appOf(calls: string[], installed: boolean, framework = "html"): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "content.config.ts": 'export default { collections: { blog: { type: "page", source: "blog/**/*.md" } } }',
    },
    config(framework, calls),
  )
  apps.push(app)
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  for (const name of ["adapter-html", "content", "db", "auth", "blob", ...(installed ? ["cms"] : [])])
    await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
  return app
}

test(
  "hamur cms migrate applies the CMS tables to cms.connection",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const result = await hamur("cms", "migrate", app.root)
    expect(result.err).toBe("")
    expect(result.code).toBe(0)
    expect(result.out).toContain("0001_tenants")
    const sqlite = new Database(join(app.root, ".data/site.sqlite"), { readonly: true })
    const tables = sqlite
      .query<{ name: string }, []>(
        "select name from sqlite_master where type = 'table' and name like 'cms_%' order by name",
      )
      .all()
      .map((row) => row.name)
    sqlite.close()
    expect(tables).toContain("cms_entries")
    expect(tables).toContain("cms_tenants")
    expect(tables).toContain("cms_deletes")
    expect(tables).toContain("cms_redirects")
    expect(tables).toContain("cms_redirect_sets")
    expect(tables).toHaveLength(18)
  },
  TIMEOUT,
)

test(
  "hamur cms init copies cms.cedar alone to server/policies/ and keeps a copy that is there",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const created = await hamur("cms", "init", app.root)
    expect([created.code, created.err]).toEqual([0, ""])
    expect(created.out).toEndWith("Created server/policies/cms.cedar")
    const copy = join(app.root, "server/policies/cms.cedar")
    const shipped = await Bun.file(join(import.meta.dir, "server/policies/cms.cedar")).text()
    expect(await Bun.file(copy).text()).toBe(shipped)
    expect(await Bun.file(join(app.root, "server/policies/cms.cedarschema")).exists()).toBe(false)
    const own = `${shipped}\n// edited\n`
    await app.write("server/policies/cms.cedar", own)
    const kept = await hamur("cms", "init", app.root)
    expect([kept.code, kept.err]).toEqual([0, ""])
    expect(kept.out).toEndWith("Kept server/policies/cms.cedar: it exists already")
    expect(await Bun.file(copy).text()).toBe(own)
  },
  TIMEOUT,
)

test(
  "without @hamur/cms installed the command names the package",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob"], false)
    const result = await hamur("cms", "migrate", app.root)
    expect(result.code).toBe(1)
    expect(result.err).toContain(
      "HAMUR_E0102 hamur cms needs @hamur/cms (bun add @hamur/cms, then add its call to use)",
    )
  },
  TIMEOUT,
)

test(
  "installed but not in use, it says to add cms() to use",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob"], true)
    await loadRows(["HAMUR_E7114"], app.root)
    const result = await hamur("cms", "migrate", app.root)
    expect(result.code).toBe(1)
    expect(result.err).toBe(
      failureText("HAMUR_E7114", "hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use"),
    )
  },
  TIMEOUT,
)

test(
  "another subcommand is refused",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const result = await hamur("cms", "sync", app.root)
    expect(result.code).toBe(2)
    expect(result.err).toBe(failureText("HAMUR_E0073", 'Unknown command "hamur cms sync"; use init or migrate'))
  },
  TIMEOUT,
)
