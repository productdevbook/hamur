import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const TIMEOUT = 300_000

const MOUNT_MODULE = `import { defineModule } from "hamur/kit";
import { join } from "node:path";
import { fs } from "hamur/storage";

export default defineModule({
  meta: { name: "test-mount" },
  setup(_, hamur) {
    hamur.options.storage.mod = fs({ base: join(hamur.options.rootDir, ".data", "mod") });
  },
});
`

const STASH = `import { defineHandler, useStorage } from "hamur/server";

export const getApiStash = defineHandler({
  route: "/api/stash",
  method: "GET",
  raw: true,
  async handler() {
    const cfg = useStorage("cfg");
    const mod = useStorage("mod");
    await cfg.setItem("k", "from-config");
    await mod.setItem("k", "from-module");
    return { cfg: await cfg.getItem("k"), mod: await mod.getItem("k") };
  },
});
`

const CACHED = `import { defineHandler } from "hamur/server";

let calls = 0;

export const getApiFakeCached = defineHandler({
  route: "/api/fake-cached",
  method: "GET",
  cache: { maxAge: 60 },
  handler() {
    return { calls: ++calls };
  },
});
`

const SETUP_TEST = `import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { $fetch, setup, useFakeTime } from "hamur/test";

const ROOT = process.env.HAMUR_TEST_ROOT!;

setup({ rootDir: ROOT, storage: "memory" });

test("a config mount and a module mount use the memory driver and write nothing to disk", async () => {
  expect(await $fetch("/api/stash")).toEqual({ cfg: "from-config", mod: "from-module" });
  expect(existsSync(join(ROOT, ".data", "cfg"))).toBe(false);
  expect(existsSync(join(ROOT, ".data", "mod"))).toBe(false);
});

test("a cached handler with maxAge 60 answers stale after advance(61000) with no real wait", async () => {
  const started = Date.now();
  const clock = useFakeTime();
  try {
    expect(await $fetch<{ calls: number }>("/api/fake-cached")).toEqual({ calls: 1 });
    expect(await $fetch<{ calls: number }>("/api/fake-cached")).toEqual({ calls: 1 });
    const before = clock.now;
    clock.advance(61_000);
    expect(clock.now - before).toBeGreaterThanOrEqual(61_000);
    let calls = 1;
    for (let attempt = 0; attempt < 40 && calls === 1; attempt++) {
      calls = (await $fetch<{ calls: number }>("/api/fake-cached")).calls;
      if (calls === 1) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(calls).toBe(2);
  } finally {
    clock.restore();
  }
  expect(Date.now() - started).toBeLessThan(30_000);
});

test("set moves the clock to a time, restore gives the real one back, and a second clock needs a restore", () => {
  const clock = useFakeTime(new Date("2030-01-01T00:00:00.000Z"));
  expect(clock.now).toBeGreaterThanOrEqual(Date.UTC(2030, 0, 1));
  expect(clock.now).toBeLessThan(Date.UTC(2030, 0, 1) + 5_000);
  expect(() => useFakeTime()).toThrow("hamur/test: useFakeTime is already active; call restore() first");
  clock.set(Date.UTC(2031, 0, 1));
  expect(new Date().getUTCFullYear()).toBe(2031);
  expect(() => clock.advance(-1)).toThrow("hamur/test: advance needs milliseconds of 0 or more (got -1)");
  clock.restore();
  expect(new Date().getUTCFullYear()).toBeLessThan(2030);
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function copyOf(name: string): Promise<string> {
  const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-fakes-")))
  roots.push(root)
  await cp(join(FIXTURES, name), root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

async function bunTest(root: string, file: string): Promise<{ code: number; output: string }> {
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(
    Bun.spawn([process.execPath, "test", `./${file}`], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

test(
  "storage memory covers config and module mounts, and useFakeTime moves a cached handler's clock",
  async () => {
    const root = await copyOf("conformance-react")
    await mkdir(join(root, "modules"), { recursive: true })
    await writeFile(join(root, "modules/mount.ts"), MOUNT_MODULE)
    await writeFile(join(root, "server/api/stash.ts"), STASH)
    await writeFile(join(root, "server/api/fake-cached.ts"), CACHED)
    const door = await readFile(join(root, "server/index.ts"), "utf8")
    await writeFile(
      join(root, "server/index.ts"),
      `${door}export { getApiStash } from "./api/stash.ts";\nexport { getApiFakeCached } from "./api/fake-cached.ts";\n`,
    )
    const config = await readFile(join(root, "hamur.config.ts"), "utf8")
    const base = JSON.stringify(join(root, ".data", "cfg"))
    await writeFile(
      join(root, "hamur.config.ts"),
      'import mount from "./modules/mount.ts";\nimport { fs } from "hamur/storage";\n' +
        config.replace(
          'framework: "react",',
          `framework: "react",\n  modules: [mount],\n  storage: { cfg: fs({ base: ${base} }) },`,
        ),
    )
    await writeFile(join(root, "fakes.test.ts"), SETUP_TEST)
    expect(await bunTest(root, "fakes.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)

test(
  "useFakeTime throws with a child server",
  async () => {
    const root = await copyOf("conformance-react")
    await writeFile(
      join(root, "child.test.ts"),
      `import { expect, test } from "bun:test";
import { $fetch, setup, useFakeTime } from "hamur/test";

setup({ rootDir: process.env.HAMUR_TEST_ROOT!, server: "bun" });

test("a child server's clock is not this process's", async () => {
  await $fetch("/api/hello");
  expect(() => useFakeTime()).toThrow('hamur/test: useFakeTime moves the clock of this process; the test app runs in a "bun" process, use server "in-process"');
});
`,
    )
    expect(await bunTest(root, "child.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
