import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hasBrowser } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { track } from "../utils/processes.ts"
import { runnerEnabled } from "./runner.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")
const TIMEOUT = 300_000

const FILES: Record<string, string> = {
  "app/components/StubHome.tsx": `import { Link, useData } from "@hamur/adapter-react";

export default function StubHome() {
  const data = useData<{ n: number }>();
  return (
    <main>
      <p>{\`n:\${data.n}\`}</p>
      <Link to="/second">Second</Link>
    </main>
  );
}
`,
  "app/components/StubSecond.tsx": `import { useData } from "@hamur/adapter-react";

export default function StubSecond() {
  const data = useData<{ m: number }>();
  return <p>{\`second:\${data.m}\`}</p>;
}
`,
}

const CHILD_TEST = `import { expect, test } from "bun:test";
import { createRouteStub, hasBrowser } from "hamur/test";
import { mountSuspended } from "@hamur/test-utils/react";

async function shown(mounted: { text(): Promise<string> }, text: string): Promise<string> {
  const end = Date.now() + 10_000;
  let current = await mounted.text();
  while (!current.includes(text) && Date.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    current = await mounted.text();
  }
  return current;
}

test.skipIf(!hasBrowser())("a Link between stubbed routes shows the next route's text from the loader of the test process, with no document request", async () => {
  const stub = createRouteStub([
    { path: "/", component: "app/components/StubHome.tsx", load: () => ({ n: 1 }) },
    {
      path: "/second",
      component: "app/components/StubSecond.tsx",
      load: () => ({ m: 2 }),
    },
  ]);
  const mounted = await mountSuspended(stub);
  try {
    expect(await shown(mounted, "n:1")).toContain("n:1");
    await mounted.click("a");
    expect(await shown(mounted, "second:2")).toContain("second:2");
    const requests = mounted.page.requests;
    expect(requests.map((request) => request.type + " " + request.url)).toContainEqual(expect.stringMatching(/^\\w+ http:\\/\\/127\\.0\\.0\\.1:\\d+\\/second\\/_payload\\.json\\?_b=hamur-test-mount-\\d+$/));
    expect(requests.filter((request) => request.type === "Document")).toHaveLength(1);
  } finally {
    await mounted.unmount().catch(() => {});
  }
}, 120_000);

test.skipIf(!hasBrowser())("a component value in a stub cannot be sent to the browser", async () => {
  const stub = createRouteStub([{ path: "/", component: "app/components/StubHome.tsx" }, { path: "/b", component: () => null }]);
  await expect(mountSuspended(stub)).rejects.toThrow('@hamur/test-utils: mountSuspended needs module paths in createRouteStub; "/b" has a component value');
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function run(): Promise<{ code: number; output: string }> {
  const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-stub-mount-")))
  roots.push(root)
  await cp(join(FIXTURES, "conformance-react"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  for (const [file, source] of Object.entries(FILES)) await writeFile(join(root, file), source)
  await writeFile(join(root, "mount.test.ts"), CHILD_TEST)
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(
    Bun.spawn([process.execPath, "test", "./mount.test.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

test.skipIf(!(runnerEnabled() && hasBrowser()))(
  "mountSuspended of a react route stub navigates with a Link, loads from the test process and sends no second document request",
  async () => {
    expect(await run()).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
