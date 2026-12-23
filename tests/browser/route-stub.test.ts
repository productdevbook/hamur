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
  "bunfig.toml": '[test]\npreload = ["hamur/test/preload"]\n',
  "app/components/StubHome.tsx": `import { Link, useData } from "@hamur/adapter-react";
import { read } from "hamur/app";

export const reads = { n: read(() => 0) };

export default function StubHome() {
  const data = useData(reads);
  return (
    <main>
      <p>{\`n:\${data.n}\`}</p>
      <Link to="/second">Second</Link>
    </main>
  );
}
`,
  "app/components/StubSecond.tsx": `import { Link, useData } from "@hamur/adapter-react";
import { read } from "hamur/app";

export const reads = { m: read(() => 0) };

export default function StubSecond() {
  const data = useData(reads);
  return (
    <main>
      <p>{\`second:\${data.m}\`}</p>
      <Link id="greet" to="/greet/ada">Greet</Link>
    </main>
  );
}
`,
  "app/components/StubGreet.tsx": `import { useData } from "@hamur/adapter-react";
import { param, read } from "hamur/app";
import { k74Greet } from "#server";

export const reads = { hello: read(k74Greet, { name: param("name") }) };

export default function StubGreet() {
  const { hello } = useData(reads);
  return <p>{hello.greeting}</p>;
}
`,
  "app/components/StubQuery.tsx": `import { useData } from "@hamur/adapter-react";
import { read, searchParam } from "hamur/app";
import { k74Greet } from "#server";

export const reads = {
  hello: read(k74Greet, { name: searchParam<string>("q") }),
  m: read((_: { q?: string }) => "", { q: searchParam("q") }),
};

export default function StubQuery() {
  const { hello, m } = useData(reads);
  return <p>{\`\${hello.greeting}, \${m}\`}</p>;
}
`,
}

const CHILD_TEST = `import { expect, test } from "bun:test";
import { createRouteStub, hasBrowser } from "hamur/test";
import { mountSuspended } from "@hamur/test-utils/react";
import { read, searchParam } from "hamur/app";
import { reads as greetReads } from "./app/components/StubGreet.tsx";
import { reads as queryReads } from "./app/components/StubQuery.tsx";

async function shown(mounted: { text(): Promise<string> }, text: string): Promise<string> {
  const end = Date.now() + 10_000;
  let current = await mounted.text();
  while (!current.includes(text) && Date.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    current = await mounted.text();
  }
  return current;
}

test.skipIf(!hasBrowser())("a Link between stubbed routes shows what a function of the test process and a handler give, with no document request", async () => {
  const stub = createRouteStub([
    { path: "/", component: "app/components/StubHome.tsx", reads: { n: read(() => 1) } },
    {
      path: "/second",
      component: "app/components/StubSecond.tsx",
      reads: { m: read(() => 2) },
    },
    { path: "/greet/:name", component: "app/components/StubGreet.tsx", reads: greetReads },
  ]);
  const mounted = await mountSuspended(stub);
  try {
    expect(await shown(mounted, "n:1")).toContain("n:1");
    await mounted.click("a");
    expect(await shown(mounted, "second:2")).toContain("second:2");
    await mounted.click("#greet");
    expect(await shown(mounted, "hello ada")).toContain("hello ada");
    const requests = mounted.page.requests;
    expect(requests.map((request) => request.type + " " + request.url)).toContainEqual(expect.stringMatching(/^\\w+ http:\\/\\/127\\.0\\.0\\.1:\\d+\\/second\\/_payload\\.json\\?_b=hamur-test-mount-\\d+$/));
    expect(requests.filter((request) => request.type === "Document")).toHaveLength(1);
  } finally {
    await mounted.unmount().catch(() => {});
  }
}, 120_000);

test.skipIf(!hasBrowser())("a read with an input from the query gets it in the browser, a function in the test process and a handler", async () => {
  const seen: unknown[] = [];
  const m = read(
    (input: { q?: string }) => {
      seen.push(input);
      return "from the test: " + input.q;
    },
    { q: searchParam("q") },
  );
  const stub = createRouteStub([{ path: "/query", component: "app/components/StubQuery.tsx", reads: { ...queryReads, m } }], { initialURL: "/query?q=two" });
  const mounted = await mountSuspended(stub);
  try {
    expect(await shown(mounted, "from the test: two")).toContain("hello two, from the test: two");
    expect(seen).toContainEqual({ q: "two" });
    expect(mounted.page.requests.filter((request) => request.type === "Document")).toHaveLength(1);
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
  "mountSuspended of a react route stub navigates with a Link, runs its reads in the test process and sends no second document request",
  async () => {
    expect(await run()).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
