import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const TIMEOUT = 300_000
const LIBRARIES = ["react", "preact", "solid", "vue", "svelte", "html"]

const shows = (value: string) => `new RegExp("Cookie: (?:<!--[^>]*-->)*${value}")`

/** The conformance page `whoami` (`useFetch("/api/whoami")`) is also written as `app/components/Whoami`. */
const first = (component: string) => `import { expect, test } from "bun:test";
import { registerEndpoint, renderComponent, renderPage } from "hamur/test";

const COMPONENT = ${JSON.stringify(component)};
const html = async () => (await renderComponent(COMPONENT)).html;

const removeBase = registerEndpoint("/api/whoami", () => ({ cookie: "base" }));

test("renderComponent and renderPage answer useFetch from the registered endpoint", async () => {
  expect(await html()).toMatch(${shows("base")});
  expect((await renderPage("/whoami")).html).toMatch(${shows("base")});
});

test("the last registration of a path wins and its remover hands over to the earlier one", async () => {
  const removeLast = registerEndpoint("/api/whoami", { handler: () => ({ cookie: "last" }) });
  expect(await html()).toMatch(${shows("last")});
  removeLast();
  expect(await html()).toMatch(${shows("base")});
});

test("a once endpoint answers the first request only and then hands over", async () => {
  registerEndpoint("/api/whoami", { once: true, handler: () => ({ cookie: "once" }) });
  expect(await html()).toMatch(${shows("once")});
  expect(await html()).toMatch(${shows("base")});
});

test("a method that is not the request's is skipped", async () => {
  const remove = registerEndpoint("/api/whoami", { method: "post", handler: () => ({ cookie: "posted" }) });
  expect(await html()).toMatch(${shows("base")});
  remove();
});

test("path is a route pattern and the handler gets the event", async () => {
  const remove = registerEndpoint("/api/:name", (event) => ({ cookie: String(event.params.name) + "-" + event.request.method }));
  expect(await html()).toMatch(${shows("whoami-GET")});
  remove();
});

test("a handler may answer a Response", async () => {
  const remove = registerEndpoint("/api/whoami", () => Response.json({ cookie: "response" }));
  expect(await html()).toMatch(${shows("response")});
  remove();
});

test("a removed endpoint reaches the app's route", async () => {
  removeBase();
  expect(await html()).toMatch(${shows("none")});
  expect((await renderPage("/whoami")).html).toMatch(${shows("none")});
});

test("a path that is no route pattern throws", () => {
  expect(() => registerEndpoint("api/x", () => 1)).toThrow('hamur/test: registerEndpoint needs a route pattern such as "/api/x" (got "api/x")');
});

test("an endpoint still registered when the file ends is dropped for the next file", () => {
  registerEndpoint("/api/whoami", () => ({ cookie: "left-behind" }));
});
`

const second = (component: string) => `import { expect, test } from "bun:test";
import { renderComponent, renderPage } from "hamur/test";

test("the endpoints of the file before ended with that file", async () => {
  expect((await renderComponent(${JSON.stringify(component)})).html).toMatch(${shows("none")});
  expect((await renderPage("/whoami")).html).toMatch(${shows("none")});
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function runIn(library: string): Promise<{ code: number; output: string }> {
  const root = realpathSync(await mkdtemp(join(tmpdir(), `hamur-endpoint-${library}-`)))
  roots.push(root)
  await cp(join(FIXTURES, `conformance-${library}`), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const page = (await readdir(join(root, "app/pages"))).find((name) => name.startsWith("whoami."))!
  const component = `app/components/Whoami${page.slice(page.indexOf("."))}`
  await writeFile(join(root, component), await readFile(join(root, "app/pages", page), "utf8"))
  await writeFile(join(root, "1-endpoints.test.ts"), first(component))
  await writeFile(join(root, "2-app.test.ts"), second(component))
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(
    Bun.spawn([process.execPath, "test", "--timeout", "60000", "./1-endpoints.test.ts", "./2-app.test.ts"], {
      cwd: root,
      env,
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

const runs = new Map(
  LIBRARIES.map((library) => [
    library,
    runIn(library).catch((error: unknown) => ({ code: -1, output: String(error) })),
  ]),
)

for (const library of LIBRARIES) {
  test(
    `registerEndpoint answers useFetch in renderComponent and renderPage of conformance-${library} and ends with the file`,
    async () => {
      expect(await runs.get(library)!).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
