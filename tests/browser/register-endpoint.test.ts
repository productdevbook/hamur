import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hasBrowser } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { track } from "../utils/processes.ts"
import { runnerEnabled } from "./runner.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")
const TIMEOUT = 300_000

const LIBRARIES = ["react", "preact", "solid", "vue", "svelte"]

// One mount server and test preload per process, so each copy runs its own bun test.
const childTest = (library: string, component: string) => `import { expect, test } from "bun:test";
import { hasBrowser, registerEndpoint } from "hamur/test";
import { mountSuspended } from "@hamur/test-utils/${library}";

const COMPONENT = ${JSON.stringify(component)};

registerEndpoint("/api/whoami", () => ({ cookie: "registered" }));

async function shown(mounted: { text(): Promise<string> }, text: string): Promise<string> {
  const end = Date.now() + 10_000;
  let current = await mounted.text();
  while (!current.includes(text) && Date.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    current = await mounted.text();
  }
  return current;
}

test.skipIf(!hasBrowser())("a component mounted in a browser shows the registered endpoint's data, a once endpoint answers one request", async () => {
  const mounted = await mountSuspended(COMPONENT);
  try {
    expect(await shown(mounted, "Cookie: registered")).toContain("Cookie: registered");
  } finally {
    await mounted.unmount();
  }
  registerEndpoint("/api/whoami", { once: true, handler: () => ({ cookie: "once" }) });
  const again = await mountSuspended(COMPONENT);
  try {
    expect(await shown(again, "Cookie: once")).toContain("Cookie: once");
  } finally {
    await again.unmount();
  }
}, 120_000);
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function runIn(library: string): Promise<{ code: number; output: string }> {
  const root = realpathSync(await mkdtemp(join(tmpdir(), `hamur-endpoint-mount-${library}-`)))
  roots.push(root)
  await cp(join(FIXTURES, `conformance-${library}`), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const page = (await readdir(join(root, "app/pages"))).find((name) => name.startsWith("whoami."))!
  const component = `app/components/Whoami${page.slice(page.indexOf("."))}`
  await writeFile(join(root, component), await readFile(join(root, "app/pages", page), "utf8"))
  await writeFile(join(root, "mount.test.ts"), childTest(library, component))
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

const enabled = runnerEnabled() && hasBrowser()

for (const library of LIBRARIES) {
  test.skipIf(!enabled)(
    `mountSuspended of @hamur/test-utils/${library} answers useFetch from registerEndpoint in a browser`,
    async () => {
      expect(await runIn(library)).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
