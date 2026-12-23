import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import pkg from "../packages/hamur/package.json" with { type: "json" }
import { linkPackages, serveOutput } from "./utils/app.ts"
import { linkTooling } from "./utils/starter.ts"
import { run } from "./init-types.ts"
import { adminBuilt } from "./utils/cms-admin.ts"
import { posix } from "./utils/paths.ts"

const STARTERS = join(import.meta.dir, "../packages/starters")
const bin = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const starters = pkg.hamur.starters.filter((starter) => starter.name !== "basic")
const savedKey = process.env.HAMUR_KEY
let parent: string
let server: ReturnType<typeof Bun.serve> | undefined

async function folders(dir: string): Promise<string[]> {
  return (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name !== "node_modules")
    .map((entry) => entry.name)
    .sort()
}

/** `packages/starters` packed as npm packs it: every file under `package/`. */
async function pack(): Promise<Uint8Array<ArrayBuffer>> {
  const files: Record<string, Uint8Array> = {}
  for await (const entry of new Bun.Glob("**/*").scan({ cwd: STARTERS, dot: true, onlyFiles: true })) {
    const path = posix(entry)
    // Bun.Archive writes a BunFile entry with no bytes; it needs the contents themselves.
    if (!path.split("/").includes("node_modules"))
      files["package/" + path] = await Bun.file(join(STARTERS, path)).bytes()
  }
  return new Uint8Array(await new Bun.Archive(files, { compress: "gzip" }).bytes())
}

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-init-starters-"))
  const tgz = await pack()
  const path = "/@hamur/starters/-/starters-" + pkg.version + ".tgz"
  server = Bun.serve({
    port: 0,
    fetch: (request) =>
      new URL(request.url).pathname === path ? new Response(tgz) : new Response("missing", { status: 404 }),
  })
  process.env.HAMUR_KEY = Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")
})

afterAll(async () => {
  server?.stop(true)
  if (savedKey === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = savedKey
  await rm(parent, { recursive: true, force: true })
})

test("hamur.starters lists basic and each starter.json of packages/starters, and each library has its folder", async () => {
  expect(pkg.hamur.starters[0]!.name).toBe("basic")
  const listed = await Promise.all(
    (await folders(STARTERS)).map(async (name) => {
      const { description, libraries } = (await Bun.file(join(STARTERS, name, "starter.json")).json()) as {
        description: string
        libraries: string[]
      }
      expect(await folders(join(STARTERS, name)), name).toEqual([...libraries].sort())
      for (const library of libraries)
        expect(await Bun.file(join(STARTERS, name, library, "package.json")).exists(), name + "/" + library).toBe(true)
      return { name, description, libraries }
    }),
  )
  expect([...starters].sort((a, b) => a.name.localeCompare(b.name))).toEqual(listed)
  expect(starters.map((starter) => starter.name)).toEqual([
    "blog",
    "docs",
    "api",
    "graphql",
    "i18n",
    "realtime",
    "saas",
    "cms",
  ])
})

test("a starter's package.json has no dependency on a workspace range and names itself {{name}}", async () => {
  for (const starter of starters) {
    for (const library of starter.libraries) {
      const manifest = (await Bun.file(join(STARTERS, starter.name, library, "package.json")).json()) as {
        name: string
        dependencies: Record<string, string>
      }
      expect(manifest.name, starter.name).toBe("{{name}}")
      for (const [name, range] of Object.entries(manifest.dependencies))
        expect(range.startsWith("workspace:"), starter.name + " " + name).toBe(false)
      expect(manifest.dependencies.hamur, starter.name).toBe(pkg.hamur.templateVersions.hamur)
    }
  }
})

test("a folder named as a domain gives the Worker, the database and the bucket names Cloudflare takes", async () => {
  const dir = join(parent, "My_Site.example.com")
  const proc = Bun.spawn([process.execPath, bin, "init", dir, "--template", "cms", "--framework", "html"], {
    cwd: parent,
    stdout: "ignore",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1", npm_config_registry: server!.url.href },
  })
  const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
  expect({ code, stderr }).toEqual({ code: 0, stderr: "" })
  expect((await Bun.file(join(dir, "package.json")).json()).name).toBe("my_site.example.com")
  expect(await Bun.file(join(dir, "wrangler.json")).json()).toMatchObject({
    name: "my-site-example-com",
    d1_databases: [{ database_name: "my-site-example-com" }],
    r2_buckets: [{ bucket_name: "my-site-example-com" }],
  })
})

describe("each (starter, library) pair: init from the packed tarball, build, and / answers 200", () => {
  for (const starter of starters) {
    for (const library of starter.libraries) {
      test(
        starter.name + " (" + library + ")",
        async () => {
          const dir = join(parent, starter.name + "-" + library)
          const proc = Bun.spawn(
            [process.execPath, bin, "init", dir, "--template", starter.name, "--framework", library],
            {
              cwd: parent,
              stdout: "pipe",
              stderr: "pipe",
              env: { ...process.env, NO_COLOR: "1", npm_config_registry: server!.url.href },
            },
          )
          const [stdout, stderr, code] = await Promise.all([
            new Response(proc.stdout).text(),
            new Response(proc.stderr).text(),
            proc.exited,
          ])
          expect({ code, stderr }).toEqual({ code: 0, stderr: "" })
          expect(stdout).toContain(
            "Created " + starter.name + "-" + library + " (" + starter.name + ", " + library + ")",
          )
          for (const path of ["AGENTS.md", ".vscode/settings.json", ".vscode/extensions.json"])
            expect(await Bun.file(join(dir, path)).exists(), path).toBe(true)
          for await (const entry of new Bun.Glob("**/*").scan({ cwd: dir, dot: true, onlyFiles: true })) {
            const path = posix(entry)
            if (path === "AGENTS.md" || path.startsWith(".vscode/")) continue
            const written = await Bun.file(join(dir, path)).text()
            expect(written, path).toBe(
              (
                await Bun.file(
                  join(STARTERS, starter.name, library, path === ".gitignore" ? "_gitignore" : path),
                ).text()
              )
                .replaceAll("{{name}}", starter.name + "-" + library)
                .replaceAll("{{name:resource}}", starter.name + "-" + library),
            )
          }

          await linkPackages(dir)
          if (starter.name === "cms") {
            // The layout generated by 0.6.0 imports this type from the server entry.
            await Bun.write(join(dir, "server/menu-types.ts"), 'export type { CmsMenuItem } from "@hamur/cms/server"\n')
          }
          if (starter.name === "blog" || starter.name === "cms") {
            await linkTooling(dir, library)
            const checked = await run(dir, [process.execPath, bin, "typecheck"])
            expect(checked.code, checked.output).toBe(0)
          }
          if (starter.name === "cms") await adminBuilt()
          await build(await createContext({ rootDir: dir }))
          const { dependencies } = (await Bun.file(join(dir, "package.json")).json()) as {
            dependencies: Record<string, string>
          }
          if (dependencies["@hamur/db"] !== undefined) {
            const migrated = Bun.spawn([process.execPath, bin, "db", "migrate", "--prod"], {
              cwd: dir,
              stdout: "pipe",
              stderr: "pipe",
              env: { ...process.env },
            })
            const [out, err, exit] = await Promise.all([
              new Response(migrated.stdout).text(),
              new Response(migrated.stderr).text(),
              migrated.exited,
            ])
            expect({ exit, text: exit === 0 ? "" : out + err }).toEqual({ exit: 0, text: "" })
            // its database is below the folder it runs in
            const served = await serveOutput(dir, "bun")
            try {
              const { status } = await fetch(served.origin, { headers: { accept: "text/html" } })
              expect({ status, output: status === 200 ? "" : served.output() }).toEqual({ status: 200, output: "" })
            } finally {
              await served.stop()
            }
            return
          }
          const mod = (await import(join(dir, ".output/server/index.mjs"))) as {
            default: { fetch(request: Request): Promise<Response> }
          }
          const home = await mod.default.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
          expect(home.status).toBe(200)
        },
        120_000,
      )
    }
  }
})
