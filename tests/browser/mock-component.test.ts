import { afterAll, expect, test } from "bun:test"
import { rm } from "node:fs/promises"
import { hasBrowser } from "../../packages/hamur/src/test/index.ts"
import { bunTest, mockComponentApp, MOCK_LIBRARIES, SHOWN } from "../utils/mock-component.ts"
import { runnerEnabled } from "./runner.ts"

const TIMEOUT = 200_000

const childTest = (library: string, ext: string) => `import { expect, test } from "bun:test";
import { hasBrowser } from "hamur/test";
import { mockComponent, mountSuspended } from "@hamur/test-utils/${library}";

await mockComponent("app/components/base/Button${ext}", "test/mocks/BaseButton${ext}");

test.skipIf(!hasBrowser())("a component mounted in a browser uses the mock of the component it renders", async () => {
  const card = await mountSuspended("app/components/Card${ext}");
  try {
    expect(await card.html()).toMatch(new RegExp(${JSON.stringify(SHOWN)}));
  } finally {
    await card.unmount();
  }
}, 60_000);
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

const enabled = runnerEnabled() && hasBrowser()

for (const [library, { ext }] of Object.entries(MOCK_LIBRARIES)) {
  test.skipIf(!enabled)(
    `mountSuspended of @hamur/test-utils/${library} mounts a component whose BaseButton is replaced by a module path`,
    async () => {
      const root = await mockComponentApp(library, { "mock.test.ts": childTest(library, ext) })
      roots.push(root)
      expect(await bunTest(root, ["./mock.test.ts"], 150_000)).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
