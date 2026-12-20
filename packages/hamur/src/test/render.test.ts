import { afterAll, describe, expect, test } from "bun:test"
import { mkdtempSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { renderComponent, renderPage } from "./render.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const root = mkdtempSync(join(tmpdir(), "hamur-render-unit-"))
afterAll(() => rmSync(root, { recursive: true, force: true }))

async function withEnv(vars: Record<string, string | undefined>, run: () => Promise<void>): Promise<void> {
  const saved = Object.fromEntries(Object.keys(vars).map((name) => [name, process.env[name]]))
  const apply = (values: Record<string, string | undefined>) => {
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
  apply(vars)
  try {
    await run()
  } finally {
    apply(saved)
  }
}

// Every case here fails before the test preload's plugin is registered, so no app is loaded into this process.
describe("renderPage and renderComponent check their place and arguments first", () => {
  test("both need bun test", () =>
    withEnv({ VITEST: "true" }, async () => {
      await expect(renderPage("/")).rejects.toThrow("HAMUR_E1330 hamur/test: renderPage needs bun test")
      await expect(renderComponent("app/components/X.vue")).rejects.toThrow(
        "HAMUR_E1330 hamur/test: renderComponent needs bun test",
      )
    }))

  test("the client target cannot render on the server", () =>
    withEnv({ VITEST: undefined, HAMUR_TEST_TARGET: "client" }, async () => {
      await expect(renderPage("/")).rejects.toThrow(
        `HAMUR_E1344 hamur/test: renderPage renders on the server; unset HAMUR_TEST_TARGET or set it to "server"`,
      )
      await expect(renderComponent("app/components/X.vue")).rejects.toThrow(
        `HAMUR_E1344 hamur/test: renderComponent renders on the server; unset HAMUR_TEST_TARGET or set it to "server"`,
      )
    }))

  test("an unknown target is refused", () =>
    withEnv({ VITEST: undefined, HAMUR_TEST_TARGET: "browser" }, async () => {
      await expect(renderPage("/")).rejects.toThrow(
        `HAMUR_E1337 hamur/test: HAMUR_TEST_TARGET must be "server" or "client" (got "browser")`,
      )
    }))

  test("component must be a module path or a component", () =>
    withEnv({ VITEST: undefined, HAMUR_TEST_TARGET: undefined }, async () => {
      await expect(renderComponent(42)).rejects.toThrow(
        "HAMUR_E1344 hamur/test: renderComponent component must be a module path, a component or a route stub (got number)",
      )
      await expect(renderComponent(null)).rejects.toThrow(
        "HAMUR_E1344 hamur/test: renderComponent component must be a module path, a component or a route stub (got null)",
      )
    }))

  test("a module path resolves from the test root", () =>
    withEnv({ VITEST: undefined, HAMUR_TEST_TARGET: undefined, HAMUR_TEST_ROOT: root }, async () => {
      await expect(renderComponent("app/components/X.vue")).rejects.toThrow(
        `HAMUR_E1341 hamur/test: renderComponent "app/components/X.vue" does not resolve from ${root}`,
      )
    }))

  test("route is a path starting with /", () =>
    withEnv({ VITEST: undefined, HAMUR_TEST_TARGET: undefined }, async () => {
      await expect(renderComponent(() => "", { route: "x" })).rejects.toThrow(
        `HAMUR_E1342 hamur/test: renderComponent route must be a path starting with "/" (got "x")`,
      )
    }))

  test("params name segments of the route", () =>
    withEnv({ VITEST: undefined, HAMUR_TEST_TARGET: undefined }, async () => {
      await expect(renderComponent(() => "", { route: "/posts/1", params: { id: "2" } })).rejects.toThrow(
        `HAMUR_E1344 hamur/test: renderComponent params.id is not a segment of route "/posts/1"`,
      )
    }))
})

const TIMEOUT = 120_000
const apps: FakeApp[] = []
afterAll(async () => {
  for (const app of apps) await app.cleanup()
})

const ERROR_PROBE = `import { renderComponent, renderPage } from ${JSON.stringify(join(import.meta.dir, "render.ts"))};

const thrown = new ReferenceError("x is not defined");
Reflect.set(globalThis, "hamurThrown", thrown);
const lines: string[] = [];
const write = process.stderr.write;
process.stderr.write = ((chunk: unknown) => (lines.push(String(chunk)), true)) as typeof process.stderr.write;

async function observe<T>(render: () => Promise<T>): Promise<{ result: T; records: number }> {
  lines.length = 0;
  const result = await render();
  return { result, records: lines.filter((line) => line.includes("x is not defined")).length };
}

const page = await observe(() => renderPage("/throws"));
const component = await observe(() => renderComponent((): string => { throw thrown; }));
const forbidden = await observe(() => renderPage("/forbidden"));
const fine = await observe(() => renderPage("/"));
const fineComponent = await observe(() => renderComponent(() => "<p>fine</p>"));
const missing = await observe(() => renderPage("/nowhere"));
const gone = await observe(() => renderPage("/gone"));
process.stderr.write = write;

console.log(JSON.stringify({
  page: { status: page.result.status, thrown: page.result.error === thrown, html: page.result.html.includes("500"), records: page.records },
  component: { status: component.result.status, thrown: component.result.error === thrown, html: component.result.html.includes("500"), shown: component.result.html.slice(0, 200), records: component.records },
  forbidden: { status: forbidden.result.status, errorStatus: (forbidden.result.error as { status?: number }).status },
  fine: { status: fine.result.status, hasError: "error" in fine.result, html: fine.result.html.includes("fine page") },
  fineComponent: { status: fineComponent.result.status, hasError: "error" in fineComponent.result, html: fineComponent.result.html },
  missing: { status: missing.result.status, hasError: "error" in missing.result },
  gone: { status: gone.result.status, errorStatus: (gone.result.error as { status?: number } | undefined)?.status },
}));
`

const PAGES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "<p>fine page</p>";`,
  "app/pages/throws.ts": `export default (): string => {\n  throw Reflect.get(globalThis, "hamurThrown");\n};`,
  "app/pages/gone.ts": `import { createError } from "hamur/app";\n\nexport default (): string => {\n  throw createError({ status: 404 });\n};`,
  "app/pages/forbidden.ts": `export default () => "<p>never</p>";`,
  "app/pages/forbidden.load.ts": `import { createError } from "hamur/app";\n\nexport const load = (): never => {\n  throw createError({ status: 403 });\n};`,
  "probe.ts": ERROR_PROBE,
}

async function probeErrors(extra: Record<string, string>): Promise<Record<string, unknown>> {
  const app = await createApp({ ...PAGES, ...extra })
  apps.push(app)
  const root = realpathSync(app.root)
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(Bun.spawn([process.execPath, "./probe.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  expect({ code, stderr }).toMatchObject({ code: 0 })
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as Record<string, unknown>
}

const EXPECTED = {
  page: { status: 500, thrown: true, html: true, records: 1 },
  component: { status: 500, thrown: true, html: true, shown: expect.any(String), records: 1 },
  forbidden: { status: 403, errorStatus: 403 },
  fine: { status: 200, hasError: false, html: true },
  fineComponent: { status: 200, hasError: false, html: "<p>fine</p>" },
  missing: { status: 404, hasError: false },
  gone: { status: 404, errorStatus: 404 },
}

test(
  "a render that threw gives the error page, its status, the thrown value and one record on stderr",
  async () => {
    expect(await probeErrors({})).toEqual(EXPECTED)
  },
  TIMEOUT,
)

test(
  "an unmatched path has no error with a not-found page either, and a page's own 404 has one",
  async () => {
    expect(await probeErrors({ "app/pages/_not-found.ts": `export default () => "<p>not here</p>";` })).toEqual(
      EXPECTED,
    )
  },
  TIMEOUT,
)

const KIT = join(import.meta.dir, "../kit/index.ts")

const MODULE_PROBE = `import { renderComponent } from ${JSON.stringify(join(import.meta.dir, "render.ts"))};

const rendered = await renderComponent("app/components/counter.ts", { props: { start: 3 } });
console.log(JSON.stringify({ status: rendered.status, html: rendered.html }));
`

test(
  "renderComponent serves an app plugin of a module that imports its generated #hamur/<name>/options",
  async () => {
    const app = await createApp(
      {
        "node_modules/fake-module/package.json": JSON.stringify({
          name: "fake-module",
          type: "module",
          exports: { ".": "./index.ts" },
        }),
        "node_modules/fake-module/index.ts": `import { addAppPlugin, addTemplate, createResolver, defineModule } from ${JSON.stringify(KIT)};
export default defineModule({
  meta: { name: "fake-module" },
  setup() {
    addTemplate({ filename: "fake/options", getContents: () => 'export default { mode: "prompt" };\\n' });
    addAppPlugin(createResolver(import.meta.url).resolve("./plugin.ts"));
  },
});
`,
        "node_modules/fake-module/plugin.ts": `import options from "#hamur/fake/options";
export default () => {
  Reflect.set(globalThis, "fakeModuleMode", options.mode);
};
`,
        "app/pages/index.ts": `export default () => "<p>home</p>";`,
        "app/components/counter.ts": `export default (props: { start: number }) => "<b>" + props.start + ":" + String(Reflect.get(globalThis, "fakeModuleMode")) + "</b>";`,
        "probe.ts": MODULE_PROBE,
      },
      `import fakeModule from "fake-module";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [fakeModule()] }));`,
    )
    apps.push(app)
    const root = realpathSync(app.root)
    const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
    delete env.HAMUR_TEST_TARGET
    delete env.VITEST
    const child = track(Bun.spawn([process.execPath, "./probe.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, stderr }).toMatchObject({ code: 0 })
    expect(JSON.parse(stdout.trim().split("\n").at(-1) ?? "")).toEqual({ status: 200, html: "<b>3:prompt</b>" })
  },
  TIMEOUT,
)

const SPA_PROBE = `import { renderComponent } from ${JSON.stringify(join(import.meta.dir, "render.ts"))};

const rendered = await renderComponent("app/components/counter.ts", { props: { start: 3 } });
console.log(JSON.stringify({ status: rendered.status, html: rendered.html }));
`

test(
  "renderComponent renders the component in an app whose config says ssr: false",
  async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<p>home</p>";`,
        "app/components/counter.ts": `export default (props: { start: number }) => "<b>" + props.start + "</b>";`,
        "probe.ts": SPA_PROBE,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ssr: false }));`,
    )
    apps.push(app)
    const root = realpathSync(app.root)
    const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
    delete env.HAMUR_TEST_TARGET
    delete env.VITEST
    const child = track(Bun.spawn([process.execPath, "./probe.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, stderr }).toMatchObject({ code: 0 })
    expect(JSON.parse(stdout.trim().split("\n").at(-1) ?? "")).toEqual({ status: 200, html: "<b>3</b>" })
  },
  TIMEOUT,
)
