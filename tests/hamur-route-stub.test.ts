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
  "app/components/StubPost.tsx": `import { useData } from "@hamur/adapter-react";
import { param, read } from "hamur/app";

export const reads = { n: read((_: { id: string }) => 0, { id: param("id") }) };

export default function StubPost() {
  const { n } = useData(reads);
  return <p>{\`post:\${n}\`}</p>;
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
  "app/components/StubSecond.tsx": `import { useData } from "@hamur/adapter-react";
import { read } from "hamur/app";

export const reads = { m: read(() => 0) };

export default function StubSecond() {
  const data = useData(reads);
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
import { param, read } from "hamur/app";
import { createRouteStub, renderComponent } from "hamur/test";
import { reads as greetReads } from "./app/components/StubGreet.tsx";

const home = "app/components/StubHome.tsx";
const n = (value: number) => ({ n: read(() => value) });

test("a route stub renders its first route with the value of its read", async () => {
  const stub = createRouteStub([{ path: "/", component: home, reads: n(1) }]);
  const rendered = await renderComponent(stub);
  expect(rendered.html).toContain("n:1");
  expect((rendered.payload as { reads: object }).reads).toEqual({ "hamur-test:stub:/": { n: 1 } });
});

test("a function runs in the test process with the input of the URL at the initialURL", async () => {
  let seen: unknown;
  const stub = createRouteStub(
    [
      { path: "/", component: home, reads: n(0) },
      {
        path: "/posts/:id",
        component: "app/components/StubPost.tsx",
        reads: {
          n: read(
            (input: { id: string }) => {
              seen = input;
              return 7;
            },
            { id: param("id") },
          ),
        },
      },
    ],
    { initialURL: "/posts/42" },
  );
  expect((await renderComponent(stub)).html).toContain("post:7");
  expect(seen).toEqual({ id: "42" });
});

test("a handler of the app gives its value, with the reads the page exports", async () => {
  const stub = createRouteStub([{ path: "/greet/:name", component: "app/components/StubGreet.tsx", reads: greetReads }], { initialURL: "/greet/ada" });
  expect((await renderComponent(stub)).html).toContain("hello ada");
});

test("children render in the parent's Outlet", async () => {
  const stub = createRouteStub([
    { path: "/", component: home, reads: n(1) },
    { path: "/parent", component: "app/components/StubParent.tsx", reads: { m: read(() => 1) }, children: [{ path: "/parent/child", component: "app/components/StubSecond.tsx", reads: { m: read(() => 2) } }] },
  ]);
  const rendered = await renderComponent(stub, { route: "/parent/child" });
  expect(rendered.html).toContain("parent");
  expect(rendered.html).toContain("second:2");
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
  expect(() => createRouteStub([{ path: "/a", component: home, reads: { post: { title: "x" } as never } }])).toThrow('hamur/test: createRouteStub route "/a" has reads.post, which read() did not make');
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

test(
  "renderComponent renders a route stub of the react fixture with its reads",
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
