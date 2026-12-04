import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

const TIMEOUT = 60_000
const dir = await mkdtemp(join(tmpdir(), "hamur-node-sqlite-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

/** Bundles a file for node with `bun:test` replaced by `node-test.ts`, runs it under `node` and gives its exit code and output. */
async function underNode(source: string): Promise<{ code: number; out: string }> {
  const entry = join(dir, `entry-${crypto.randomUUID()}.ts`)
  await Bun.write(entry, source)
  const built = await Bun.build({
    entrypoints: [entry],
    target: "node",
    format: "esm",
    outdir: join(dir, "out"),
    naming: "[name].mjs",
    plugins: [
      {
        name: "node-test",
        setup: (build) =>
          void build.onResolve({ filter: /^bun:test$/ }, () => ({ path: join(import.meta.dir, "node-test.ts") })),
      },
    ],
  })
  if (!built.success) throw new AggregateError(built.logs, "bundling for node failed")
  const child = Bun.spawn(["node", built.outputs[0]!.path], { cwd: dir, stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, out: out + err }
}

test(
  "the connector suite passes on node-sqlite under node",
  async () => {
    const { code, out } =
      await underNode(`import { connectorSuite } from ${JSON.stringify(join(import.meta.dir, "suite.ts"))};
import openNodeSqlite from ${JSON.stringify(join(import.meta.dir, "node-sqlite.ts"))};
connectorSuite("node-sqlite", "sqlite", () => openNodeSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }));
`)
    expect(out).toMatch(/ℹ fail 0\n/)
    expect(out).toMatch(/ℹ skipped 0\n/)
    expect(out).toMatch(/ℹ pass [1-9]\d*\n/)
    expect(code).toBe(0)
  },
  TIMEOUT,
)

test(
  "under node a file path gets its directory created, runs in WAL, and its rows outlive the connection",
  async () => {
    const path = join(dir, "nested/app.sqlite")
    const { code, out } =
      await underNode(`import openNodeSqlite from ${JSON.stringify(join(import.meta.dir, "node-sqlite.ts"))};
const db = openNodeSqlite({ name: "default", dialect: "sqlite", path: ${JSON.stringify(path)} });
await db.exec("create table t (v text)");
const written = await db.run("insert into t (v) values (?)", ["kept"]);
const mode = await db.all("pragma journal_mode", []);
await db.close();
const again = openNodeSqlite({ name: "default", dialect: "sqlite", path: ${JSON.stringify(path)} });
console.log(JSON.stringify({ written, mode, rows: await again.all("select v from t", []), version: process.versions.node.split(".")[0] }));
await again.close();
`)
    expect(code).toBe(0)
    const result = JSON.parse(out)
    expect(result).toEqual({
      written: { changes: 1, lastInsertId: 1 },
      mode: [{ journal_mode: "wal" }],
      rows: [{ v: "kept" }],
      version: expect.any(String),
    })
    expect(Number(result.version)).toBeGreaterThanOrEqual(24)
  },
  TIMEOUT,
)
