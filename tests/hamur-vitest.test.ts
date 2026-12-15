import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const FIXTURE = join(import.meta.dir, "fixtures/base-html")
const TIMEOUT = 300_000

const online = await globalThis
  .fetch("https://registry.npmjs.org/vitest", { method: "HEAD", signal: AbortSignal.timeout(5_000) })
  .then(
    (response) => response.ok,
    () => false,
  )
const node = Bun.which("node")
const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function run(command: string[], cwd: string, timeout: number): Promise<{ code: number; output: string }> {
  const child = track(
    Bun.spawn(command, {
      cwd,
      env: { ...process.env, PATH: `${dirname(process.execPath)}:${process.env.PATH}`, CI: "1" },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  const timer = setTimeout(() => child.kill("SIGKILL"), timeout)
  try {
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    return { code, output: `${out}\n${err}` }
  } finally {
    clearTimeout(timer)
  }
}

test.skipIf(!online || !node)(
  "vitest run passes setup and fetch under Node",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-vitest-"))
    roots.push(root)
    await cp(FIXTURE, root, { recursive: true })
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ name: "hamur-vitest-app", private: true, type: "module" }),
    )
    const installed = await run([process.execPath, "add", "-d", "vitest"], root, 120_000)
    expect(installed.code, installed.output).toBe(0)
    await linkPackages(root)
    await writeFile(
      join(root, "vitest.config.ts"),
      `export default { test: { globals: true, include: ["app.test.ts"], testTimeout: 120000, hookTimeout: 150000 } };\n`,
    )
    await writeFile(
      join(root, "app.test.ts"),
      `import { fetch, setup } from "hamur/test";

setup();

test("the home page answers", async () => {
  const response = await fetch("/", { headers: { accept: "text/html" } });
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("<h1>Base</h1>");
});
`,
    )
    const result = await run([node!, join(root, "node_modules/vitest/vitest.mjs"), "run"], root, 200_000)
    expect(result.code, result.output).toBe(0)
    expect(result.output).toContain("1 passed")
  },
  TIMEOUT,
)

test.skipIf(!online || !node)(
  "vitest run checks policies with createAuthorizer under Node",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-vitest-authz-"))
    roots.push(root)
    await cp(join(import.meta.dir, "fixtures/authz"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.output)$|\.test\.ts$/.test(source),
    })
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ name: "hamur-vitest-authz", private: true, type: "module" }),
    )
    const installed = await run([process.execPath, "add", "-d", "vitest"], root, 120_000)
    expect(installed.code, installed.output).toBe(0)
    await linkPackages(root)
    await writeFile(
      join(root, "vitest.config.ts"),
      `export default { test: { globals: true, include: ["policies.test.ts"], testTimeout: 120000, hookTimeout: 150000 } };\n`,
    )
    await writeFile(
      join(root, "policies.test.ts"),
      `import { createAuthorizer } from "hamur/test";

test("an owner moves a light pallet", async () => {
  const authz = await createAuthorizer({ rootDir: import.meta.dirname });
  const result = authz.check({
    principal: { type: "Clerk", id: "ada" },
    action: "move",
    resource: { type: "Pallet", id: "p1" },
    entities: [
      { uid: { type: "Clerk", id: "ada" }, attrs: { name: "Ada" } },
      { uid: { type: "Pallet", id: "p1" }, attrs: { owner: { type: "Clerk", id: "ada" }, weight: 10, labels: [] } },
    ],
  });
  expect(result.decision).toBe("allow");
  expect(result.determining).toEqual(["pallet-owner"]);
});
`,
    )
    const result = await run([node!, join(root, "node_modules/vitest/vitest.mjs"), "run"], root, 200_000)
    expect(result.code, result.output).toBe(0)
    expect(result.output).toContain("1 passed")
  },
  TIMEOUT,
)
