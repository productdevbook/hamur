import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const TIMEOUT = 300_000

const STUB_FILES: Record<string, string> = {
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
  "app/components/StubParent.tsx": `import { Outlet } from "@hamur/adapter-react";

export default function StubParent() {
  return (
    <section>
      <h1>parent</h1>
      <Outlet />
    </section>
  );
}
`,
}

const CHILD_TEST = `import { expect, test } from "bun:test";
import { createRouteStub, renderComponent } from "hamur/test";

const home = "app/components/StubHome.tsx";
const shows = (value: string) => new RegExp(value.replace(":", ":(?:<!--[^>]*-->)*"));

test("a route stub renders its first route with the loader's data", async () => {
  const stub = createRouteStub([{ path: "/", component: home, load: () => ({ n: 1 }) }]);
  expect((await renderComponent(stub)).html).toMatch(shows("n:1"));
});

test("the loader runs with the request's params and route at the initialURL", async () => {
  let seen: unknown;
  const stub = createRouteStub(
    [
      { path: "/", component: home, load: () => ({ n: 0 }) },
      {
        path: "/posts/:id",
        component: home,
        load: (ctx) => {
          seen = ctx.params;
          return { n: 7 };
        },
      },
    ],
    { initialURL: "/posts/42" },
  );
  expect((await renderComponent(stub)).html).toMatch(shows("n:7"));
  expect(seen).toEqual({ id: "42" });
});

test("children render in the parent's Outlet", async () => {
  const stub = createRouteStub([
    { path: "/", component: home, load: () => ({ n: 1 }) },
    { path: "/parent", component: "app/components/StubParent.tsx", children: [{ path: "/parent/child", component: "app/components/StubSecond.tsx", load: () => ({ m: 2 }) }] },
  ]);
  const rendered = await renderComponent(stub, { route: "/parent/child" });
  expect(rendered.html).toContain("parent");
  expect(rendered.html).toMatch(shows("second:2"));
});

test("a component value works as in renderComponent", async () => {
  const stub = createRouteStub([{ path: "/", component: () => "plain" }]);
  expect((await renderComponent(stub)).html).toContain("plain");
});

test("a bad stub throws with the path named", () => {
  expect(() => createRouteStub([{ path: "a", component: home }])).toThrow('hamur/test: createRouteStub route path must start with "/" (got "a")');
  expect(() => createRouteStub([{ path: "/a", component: home }, { path: "/a", component: home }])).toThrow('hamur/test: createRouteStub has the path "/a" twice');
  expect(() => createRouteStub([{ path: "/a", component: undefined }])).toThrow('hamur/test: createRouteStub route "/a" needs a component');
  expect(() => createRouteStub([{ path: "/a", component: home }], { initialURL: "/c" })).toThrow('hamur/test: createRouteStub initialURL "/c" matches no route');
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

test(
  "renderComponent renders a route stub of the react fixture with its loaders",
  async () => {
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-stub-")))
    roots.push(root)
    await cp(join(FIXTURES, "conformance-react"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    for (const [file, source] of Object.entries(STUB_FILES)) await writeFile(join(root, file), source)
    await writeFile(join(root, "stub.test.ts"), CHILD_TEST)
    const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
    delete env.HAMUR_TEST_TARGET
    delete env.VITEST
    const child = track(
      Bun.spawn([process.execPath, "test", "./stub.test.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
    )
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, output: `${stdout}\n${stderr}` }).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
