import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { pagePath } from "../conformance/module-runner.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

/** The app keeps the choice itself: it writes localStorage on each button and hands the stored value back through `consent`. */
const files: Record<string, string> = {
  "public/consent.js": "window.__consentRuns = (window.__consentRuns || 0) + 1;\n",
  [pagePath("react", "scripts-consent")]: `import { useMemo } from "react";
import { useScript, useScriptTriggerConsent } from "@hamur/scripts/react";

const stored = (): Promise<boolean> | undefined => (typeof localStorage === "undefined" ? undefined : Promise.resolve(localStorage.getItem("consent") === "granted"));

export default function Page() {
  const consent = useScriptTriggerConsent({ consent: useMemo(stored, []) });
  useScript("/consent.js", { trigger: consent });
  const accept = () => {
    localStorage.setItem("consent", "granted");
    consent.accept();
  };
  const revoke = () => {
    localStorage.setItem("consent", "denied");
    consent.revoke();
  };
  return <main><h1>Script consent</h1><button onClick={accept}>Accept</button><button onClick={revoke}>Revoke</button></main>;
}
`,
}

const requests = (page: Page) => page.requests.filter((url) => new URL(url).pathname === "/consent.js").length
const runs = (page: Page) => page.evaluate<number | undefined>("window.__consentRuns")
const hinted = (page: Page) =>
  page.evaluate<boolean>(`document.querySelector('[href$="/consent.js"], [src$="/consent.js"]') !== null`)

const open = async (page: Page) => {
  await page.goto("/scripts-consent")
  await page.waitForPage("Script consent", "/scripts-consent")
  await Bun.sleep(300)
}

browserDescribe("@hamur/scripts consent", () => {
  for (const library of LIBRARIES.filter((name) => name === "react")) {
    describe(`conformance-${library} · preview with @hamur/scripts consent`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "scripts-consent", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (config) => 'import scripts from "@hamur/scripts";\n' + withUse(config, "scripts()"),
          )
          for (const [path, content] of Object.entries(files)) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-scripts-consent`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a script bound to the consent trigger is not requested before accept() and loads after it; after revoke() and a reload it is not requested",
        target,
        async (page) => {
          await open(page)
          expect(requests(page)).toBe(0)
          expect(await hinted(page)).toBe(false)

          await page.click("Accept")
          await page.waitFor(
            () => runs(page),
            (count) => count === 1,
            "the consented script",
          )
          expect(requests(page)).toBe(1)

          await open(page)
          await page.waitFor(
            () => runs(page),
            (count) => count === 1,
            "the script after a reload with the stored consent",
          )

          await page.click("Revoke")
          expect(await runs(page)).toBe(1)
          const before = requests(page)
          await open(page)
          expect(await runs(page)).toBeUndefined()
          expect(await hinted(page)).toBe(false)
          expect(requests(page)).toBe(before)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})
