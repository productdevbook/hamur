import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { appendFile, cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const TIMEOUT = 300_000

/** A component of each library that shows `useRoute().path`, written into the copy of its conformance fixture. */
const COMPONENTS: Record<string, { file: string; source: string }> = {
  react: {
    file: "app/components/RoutePath.tsx",
    source: `import { useRoute } from "@hamur/adapter-react";\n\nexport default function RoutePath() {\n  const route = useRoute();\n  return <p>{\`path:\${route.path}\`}</p>;\n}\n`,
  },
  preact: {
    file: "app/components/RoutePath.tsx",
    source: `import { useRoute } from "@hamur/adapter-preact";\n\nexport default function RoutePath() {\n  const route = useRoute();\n  return <p>{\`path:\${route.path}\`}</p>;\n}\n`,
  },
  solid: {
    file: "app/components/RoutePath.tsx",
    source: `import { useRoute } from "@hamur/adapter-solid";\n\nexport default function RoutePath() {\n  const route = useRoute();\n  return <p>{\`path:\${route().path}\`}</p>;\n}\n`,
  },
  vue: {
    file: "app/components/RoutePath.vue",
    source: `<script setup lang="ts">\nimport { useRoute } from "@hamur/adapter-vue";\n\nconst route = useRoute();\n</script>\n\n<template>\n  <p>{{ \`path:\${route.path}\` }}</p>\n</template>\n`,
  },
  svelte: {
    file: "app/components/RoutePath.svelte",
    source: `<script lang="ts">\n  import { useRoute } from "@hamur/adapter-svelte";\n\n  const route = useRoute();\n</script>\n\n<p>{\`path:\${route.path}\`}</p>\n`,
  },
  html: {
    file: "app/components/RoutePath.ts",
    source: `import { useRoute } from "@hamur/adapter-html";\n\nexport default function RoutePath(): string {\n  return \`<p>path:\${useRoute().path}</p>\`;\n}\n`,
  },
}

/** A component, and so a page, that throws the error its test puts on `globalThis`. */
const THROWS: Record<string, { ext: string; source: string }> = {
  react: {
    ext: ".tsx",
    source: `export default function Throws() {\n  throw Reflect.get(globalThis, "hamurThrown");\n}\n`,
  },
  preact: {
    ext: ".tsx",
    source: `export default function Throws() {\n  throw Reflect.get(globalThis, "hamurThrown");\n}\n`,
  },
  solid: {
    ext: ".tsx",
    source: `export default function Throws() {\n  throw Reflect.get(globalThis, "hamurThrown");\n}\n`,
  },
  vue: {
    ext: ".vue",
    source: `<script setup lang="ts">\nthrow Reflect.get(globalThis, "hamurThrown");\n</script>\n\n<template>\n  <p>never</p>\n</template>\n`,
  },
  svelte: {
    ext: ".svelte",
    source: `<script lang="ts">\n  throw Reflect.get(globalThis, "hamurThrown");\n</script>\n\n<p>never</p>\n`,
  },
  html: {
    ext: ".ts",
    source: `export default function Throws(): string {\n  throw Reflect.get(globalThis, "hamurThrown");\n}\n`,
  },
}

/** `source` as a page that reads `handler` of `#server`, in the module script of its library. */
function pageReading(handler: string, source: string, ext: string): string {
  const declared = `import { ${handler} } from "#server";\nimport { read } from "hamur/app";\n\nexport const reads = { value: read(${handler}) };\n`
  if (ext === ".vue") return `<script lang="ts">\n${declared}</script>\n\n${source}`
  if (ext === ".svelte") return `<script module lang="ts">\n${declared}</script>\n\n${source}`
  return `${declared}${source}`
}

/** A read that gives the runtime config it sees and the one of a server route it fetches in process. */
const RC_READ = `import { $fetch, defineHandler, useRuntimeConfig } from "hamur/server";\n\nexport const readRc = defineHandler({\n  method: "GET",\n  async handler(_input: void, { event }) {\n    return { site: useRuntimeConfig(event).public.site, api: await $fetch("/api/rc") };\n  },\n});\n`
const FORBIDDEN_READ = `import { createError } from "hamur/app";\nimport { defineHandler } from "hamur/server";\n\nexport const readForbidden = defineHandler({\n  method: "GET",\n  handler(): never {\n    throw createError({ status: 403 });\n  },\n});\n`
const RC_ROUTE = `import { defineHandler, useRuntimeConfig } from "hamur/server";\n\nexport const getApiRc = defineHandler({\n  route: "/api/rc",\n  method: "GET",\n  raw: true,\n  handler(_, { event }) {\n    return { site: useRuntimeConfig(event).public.site };\n  },\n});\n`

/** Runs in the copy as the app's own test file, with no bunfig preload: the helpers register the test preload's plugin themselves. */
const childTest = (component: string, throws: string) => `import { expect, spyOn, test } from "bun:test";
import { renderComponent, renderPage } from "hamur/test";

const POST = "Post: (?:<!--[^>]*-->)*";
const MESSAGE = "x is not defined";

async function recorded(run) {
  const stderr = spyOn(process.stderr, "write").mockImplementation(() => true);
  const consoleError = spyOn(console, "error").mockImplementation(() => {});
  try {
    const result = await run();
    const text = [...stderr.mock.calls, ...consoleError.mock.calls].map((call) => String(call[0])).join("");
    return { result, records: text.split("\\n").filter((line) => line.includes(MESSAGE)) };
  } finally {
    stderr.mockRestore();
    consoleError.mockRestore();
  }
}

test("a component reading useRoute() shows the route it is rendered at", async () => {
  const rendered = await renderComponent(${JSON.stringify(component)}, { route: "/x" });
  expect(rendered.html).toContain("path:/x");
  expect(rendered.html).not.toContain("<html");
});

test("data replaces the read of the matched page", async () => {
  const page = await renderPage("/blog/x", { data: { blogSlug: { post: "mocked" } } });
  expect(page.status).toBe(200);
  expect(page.html).toMatch(new RegExp(POST + "mocked"));
  expect(page.head).toContain("<meta");
});

test("without data the page's read runs", async () => {
  const page = await renderPage("/blog/x");
  expect(page.html).toMatch(new RegExp(POST + "x<"));
});

test("data on a page without reads throws", async () => {
  await expect(renderPage("/about", { data: { post: "mocked" } })).rejects.toThrow('hamur/test: renderPage data replaces the reads of a page; /about has no read "post"');
});

test("runtimeConfig reaches the read, the server route it fetches and the page", async () => {
  const runtimeConfig = { public: { site: "Overridden" } };
  const loaded = await renderPage("/rc", { runtimeConfig });
  expect(loaded.status).toBe(200);
  expect(JSON.stringify(loaded.payload)).toContain('{"site":"Overridden","api":{"site":"Overridden"}}');
  const page = await renderPage("/app-info", { runtimeConfig });
  expect(page.html).toMatch(/Runtime config: (?:<!--[^>]*-->)*Overridden/);
  expect(JSON.stringify((await renderPage("/rc")).payload)).toContain('{"site":"Conformance","api":{"site":"Conformance"}}');
});

test("an unknown path renders the not-found page and threw nothing", async () => {
  const page = await renderPage("/no-such-page");
  expect(page.status).toBe(404);
  expect("error" in page).toBe(false);
});

test("a component that renders has status 200 and no error key, nor has a page", async () => {
  const rendered = await renderComponent(${JSON.stringify(component)});
  expect(rendered.status).toBe(200);
  expect("error" in rendered).toBe(false);
  const page = await renderPage("/blog/x");
  expect(page.status).toBe(200);
  expect("error" in page).toBe(false);
});

test("a component that throws gives the error page, its status, the thrown error and one record on stderr", async () => {
  const thrown = new ReferenceError(MESSAGE);
  Reflect.set(globalThis, "hamurThrown", thrown);
  const { result, records } = await recorded(() => renderComponent(${JSON.stringify(throws)}));
  expect(result.status).toBe(500);
  expect(result.error).toBe(thrown);
  expect(result.html).toContain("Conformance error page");
  expect(records).toHaveLength(1);
});

test("a page that throws gives the error page, its status, the thrown error and one record on stderr", async () => {
  const thrown = new ReferenceError(MESSAGE);
  Reflect.set(globalThis, "hamurThrown", thrown);
  const { result, records } = await recorded(() => renderPage("/throws"));
  expect(result.status).toBe(500);
  expect(result.error).toBe(thrown);
  expect(result.html).toContain("Conformance error page");
  expect(records).toHaveLength(1);
});

test("a read that throws createError gives its status and that error", async () => {
  const page = await renderPage("/forbidden");
  expect(page.status).toBe(403);
  expect(page.error).toMatchObject({ status: 403 });
  expect(page.html).toContain("Conformance error page");
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function runIn(library: string): Promise<{ code: number; output: string }> {
  // A fixture has no node_modules of its own, and on macOS the temp dir is a symlink: the copy is named by its real path.
  const root = realpathSync(await mkdtemp(join(tmpdir(), `hamur-render-${library}-`)))
  roots.push(root)
  await cp(join(FIXTURES, `conformance-${library}`), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const { file, source } = COMPONENTS[library]!
  await writeFile(join(root, file), source)
  const ext = file.slice(file.lastIndexOf("."))
  await writeFile(join(root, `app/pages/rc${ext}`), pageReading("readRc", source, ext))
  await writeFile(join(root, "server/rc.ts"), RC_READ)
  await writeFile(join(root, "server/forbidden.ts"), FORBIDDEN_READ)
  await writeFile(join(root, "server/api/rc.get.ts"), RC_ROUTE)
  await appendFile(
    join(root, "server/index.ts"),
    `export { getApiRc } from "./api/rc.get.ts";\nexport { readForbidden } from "./forbidden.ts";\nexport { readRc } from "./rc.ts";\n`,
  )
  const throws = THROWS[library]!
  await writeFile(join(root, `app/components/Throws${throws.ext}`), throws.source)
  await writeFile(join(root, `app/pages/throws${throws.ext}`), throws.source)
  await writeFile(join(root, `app/pages/forbidden${ext}`), pageReading("readForbidden", source, ext))
  await writeFile(join(root, "render.test.ts"), childTest(file, `app/components/Throws${throws.ext}`))
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(
    Bun.spawn([process.execPath, "test", "./render.test.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

// Each app needs a bun test run of its own (one test preload per process), so all six run side by side.
const runs = new Map(
  Object.keys(COMPONENTS).map((library) => [
    library,
    runIn(library).catch((error: unknown) => ({ code: -1, output: String(error) })),
  ]),
)

for (const library of Object.keys(COMPONENTS)) {
  test(
    `renderComponent and renderPage render conformance-${library} from source`,
    async () => {
      const result = await runs.get(library)!
      expect(result).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
