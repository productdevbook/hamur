import { afterAll, expect, test } from "bun:test"
import { rm } from "node:fs/promises"
import { bunTest, mockComponentApp, MOCK_LIBRARIES, SHOWN } from "./utils/mock-component.ts"

const TIMEOUT = 200_000

const byPath = (library: string, ext: string) => `import { expect, test } from "bun:test";
import { renderComponent, renderPage } from "hamur/test";
import { mockComponent, mountSuspended } from "@hamur/test-utils/${library}";

const PATH = "app/components/base/Button${ext}";
await mockComponent(PATH, "test/mocks/BaseButton${ext}");

test("a module path shows the mock where a page and a component import the file", async () => {
  expect((await renderPage("/")).html).toMatch(new RegExp(${JSON.stringify(SHOWN)}));
  expect((await renderComponent("app/components/Card${ext}")).html).toMatch(new RegExp(${JSON.stringify(SHOWN)}));
});

test("a path that does not resolve throws", async () => {
  await expect(mockComponent("app/components/base/Buton${ext}", "test/mocks/BaseButton${ext}")).rejects.toThrow(\`@hamur/test-utils: mockComponent "app/components/base/Buton${ext}" does not resolve from \${process.env.HAMUR_TEST_ROOT}\`);
});

test("a factory replaces a module path in the source place", async () => {
  await mockComponent(PATH, "test/mocks/FactoryButton${ext}");
  expect((await renderPage("/")).html).toMatch(/factory:(?:<!--[^>]*-->)*Press/);
  const { default: Base } = await import("./test/mocks/BaseButton${ext}");
  await mockComponent(PATH, () => ({ default: Base }));
  for (const html of [(await renderPage("/")).html, (await renderComponent("app/components/Card${ext}")).html]) {
    expect(html).toMatch(new RegExp(${JSON.stringify(SHOWN)}));
    expect(html).not.toContain("factory:");
  }
});

test("a factory cannot be mounted in a browser", async () => {
  await expect(mountSuspended("app/components/Card${ext}")).rejects.toThrow(
    \`@hamur/test-utils: mountSuspended cannot send the factory of mockComponent("\${PATH}") to the browser; pass a module path: mockComponent("\${PATH}", "test/mocks/Button${ext}")\`,
  );
});
`

const real = (ext: string) => `import { expect, test } from "bun:test";
import { renderComponent, renderPage } from "hamur/test";

test("the mocks of the files before ended with those files", async () => {
  for (const html of [(await renderPage("/")).html, (await renderComponent("app/components/Card${ext}")).html]) {
    expect(html).toMatch(/<button[^>]*>(?:<!--[^>]*-->)*Press(?:<!--[^>]*-->)*<\\/button>/);
    expect(html).not.toContain("mock:");
    expect(html).not.toContain("factory:");
  }
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

for (const [library, { ext }] of Object.entries(MOCK_LIBRARIES)) {
  test(
    `mockComponent of @hamur/test-utils/${library} replaces BaseButton by its path, ends with the file, and refuses a factory in a browser`,
    async () => {
      const root = await mockComponentApp(library, {
        "1-path.test.ts": byPath(library, ext),
        "2-real.test.ts": real(ext),
      })
      roots.push(root)
      expect(await bunTest(root, ["./1-path.test.ts", "./2-real.test.ts"])).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
