// Run alone: the second round of builds reads packages/hamur/package.json with the field, which the finally block takes out again.
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../tests/utils/app.ts"

const REPO = join(import.meta.dir, "..")
const PACKAGE = join(REPO, "packages/hamur/package.json")
const FIXTURES = ["react", "html"]
const SIDE_EFFECTS = ["**/*.css"]

interface Written {
  files: number
  raw: number
  gzip: number
}

async function written(library: string): Promise<Written> {
  const root = await mkdtemp(join(tmpdir(), `hamur-side-effects-${library}-`))
  try {
    await cp(join(REPO, "tests/fixtures", `conformance-${library}`), root, {
      recursive: true,
      filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const result = Bun.spawnSync(["bun", join(REPO, "packages/hamur/bin/hamur.ts"), "build", ".", "--preset", "bun"], {
      cwd: root,
      env: { ...process.env, NODE_ENV: "production" },
      stdout: "pipe",
      stderr: "pipe",
    })
    if (result.exitCode !== 0)
      throw new Error(`hamur build of conformance-${library} failed:\n${result.stderr.toString()}`)
    const dir = join(root, ".output/public/_hamur")
    const out: Written = { files: 0, raw: 0, gzip: 0 }
    for (const name of (await readdir(dir)).filter((file) => file.endsWith(".js"))) {
      const bytes = await readFile(join(dir, name))
      out.files++
      out.raw += bytes.length
      out.gzip += Bun.gzipSync(bytes).length
    }
    return out
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const original = await readFile(PACKAGE, "utf8")
if ("sideEffects" in JSON.parse(original))
  throw new Error(`${PACKAGE} already has a sideEffects field; the probe compares against none`)
const rows: string[] = []
try {
  const before = new Map<string, Written>()
  for (const library of FIXTURES) before.set(library, await written(library))
  await writeFile(PACKAGE, `${JSON.stringify({ ...JSON.parse(original), sideEffects: SIDE_EFFECTS }, null, 2)}\n`)
  for (const library of FIXTURES) {
    const without = before.get(library)!
    const marked = await written(library)
    rows.push(
      `| conformance-${library} | ${without.files} | ${without.raw} / ${without.gzip} | ${marked.files} | ${marked.raw} / ${marked.gzip} | ${without.raw - marked.raw} / ${without.gzip - marked.gzip} |`,
    )
  }
} finally {
  await writeFile(PACKAGE, original)
}
console.log(`sideEffects: ${JSON.stringify(SIDE_EFFECTS)}`)
console.log(
  "| Fixture | Files without | Without, raw / gzip B (each file gzipped alone) | Files with | With, raw / gzip B | Saved, raw / gzip B |",
)
console.log("| --- | ---: | ---: | ---: | ---: | ---: |")
for (const row of rows) console.log(row)
