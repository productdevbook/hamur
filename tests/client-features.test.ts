import { expect, test } from "bun:test"
import { buildClient } from "../packages/hamur/src/build/client.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp } from "./utils/app.ts"
import { outputText } from "./utils/vite-compat.ts"

for (const enabled of [false, true]) {
  test(`production client ${enabled ? "with" : "without"} app features`, async () => {
    const app = await createApp({
      "app/pages/index.ts": "export default () => 'home'",
      "app/pages/next.ts": "export default () => 'next'",
      ...(enabled
        ? {
            "app/pages/next/@side/default.ts": "export default () => 'sidebar'",
            "app/pages/post/[slug].ts": "export default () => 'post'",
            "app/pages/post/[slug].load.ts":
              "export const entries = () => [{ slug: 'a' }]; export const dynamicParams = false; export const load = () => ({});",
            "app/plugins/setup.client.ts": "export default () => console.log('installed plugin')",
            "app/pages/_meta.ts": "export const meta = { middleware: () => console.log('root middleware') }",
          }
        : {}),
    })
    try {
      await buildClient(
        await createContext({
          rootDir: app.root,
          dev: false,
          overrides: enabled ? { routeRules: { "/old/**": { redirect: "/next" } } } : {},
        }),
      )
      const code = await outputText(app.root + "/.output/public")
      for (const marker of ["installed plugin", "root middleware"]) expect(code.includes(marker), marker).toBe(enabled)
      expect(code.includes("HAMUR_E2471")).toBe(enabled)
      expect(code.includes("app plugins failed")).toBe(enabled)
      expect(code.includes("default.<ext> of slot @")).toBe(enabled)
      expect(code.includes("The params file")).toBe(enabled)
    } finally {
      await app.cleanup()
    }
  }, 60000)
}
