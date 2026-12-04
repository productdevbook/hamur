import { afterAll, beforeAll, describe, expect } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const NAV = `import { Link, useRouter } from "@hamur/adapter-react";

export default function CfNav() {
  const router = useRouter();
  return (
    <main>
      <h1>CF nav</h1>
      <p>
        <Link to="/about" viewTransition>CF link view transition</Link>
      </p>
      <p>
        <button type="button" onClick={() => void router.push("/about", { viewTransition: true })}>CF navigate view transition</button>
      </p>
      <p>
        <Link to="/cf-kept">CF go kept</Link>
      </p>
    </main>
  );
}
`

const KEPT = `import { Link } from "@hamur/adapter-react";
import { useState } from "react";

export const meta = { keepalive: true };

export default function CfKept() {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>CF kept</h1>
      <p>CF count {count}</p>
      <p>
        <button type="button" onClick={() => setCount(count + 1)}>CF add</button>
      </p>
      <p>
        <Link to="/cf-nav">CF back to nav</Link>
      </p>
    </main>
  );
}
`

const WRAP_VIEW_TRANSITION = `(() => {
  const original = document.startViewTransition.bind(document);
  window.__vtCalls = 0;
  window.__vtDone = 0;
  document.startViewTransition = (argument) => {
    window.__vtCalls++;
    const transition = original(argument);
    transition.finished.then(() => { window.__vtDone++; }, () => { window.__vtDone++; });
    return transition;
  };
})()`

const settledViewTransitions = (page: Page) =>
  page.waitFor(
    () => page.evaluate<number[]>("[window.__vtCalls, window.__vtDone]"),
    (counts) => counts[0]! >= 1 && counts[1]! >= 1,
    "a finished view transition",
  )
const atPath = (page: Page, path: string) =>
  page.waitFor(
    () => page.path(),
    (value) => value === path,
    path,
  )

browserDescribe("a feature switched on only at run time loads where the navigator asks and runs", () => {
  describe("conformance-react · app.viewTransition and app.keepalive off", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    beforeAll(async () => {
      server = await previewChanged("react", "client-features", async (root) => {
        await writeFile(join(root, "app/pages/cf-nav.tsx"), NAV)
        await writeFile(join(root, "app/pages/cf-kept.tsx"), KEPT)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => void server?.stop())
    const target = {
      label: "react-client-features",
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("Link viewTransition starts one view transition on its navigation", target, async (page) => {
      await page.goto("/cf-nav")
      await page.waitForPage("CF nav", "/cf-nav")
      expect(await page.evaluate<boolean>(`typeof document.startViewTransition === "function"`)).toBe(true)
      await page.evaluate(WRAP_VIEW_TRANSITION)
      await page.click("CF link view transition")
      await page.waitForPage("About", "/about")
      await settledViewTransitions(page)
      expect(await page.evaluate<number>("window.__vtCalls")).toBe(1)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "navigate(to, { viewTransition: true }) starts one view transition on its navigation",
      target,
      async (page) => {
        await page.goto("/cf-nav")
        await page.waitForPage("CF nav", "/cf-nav")
        await page.evaluate(WRAP_VIEW_TRANSITION)
        await page.click("CF navigate view transition")
        await page.waitForPage("About", "/about")
        await settledViewTransitions(page)
        expect(await page.evaluate<number>("window.__vtCalls")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "meta.keepalive keeps the state of a page a client navigation left and came back to",
      target,
      async (page) => {
        await page.goto("/cf-nav")
        await page.waitForPage("CF nav", "/cf-nav")
        await page.click("CF go kept")
        await atPath(page, "/cf-kept")
        await page.waitForText("CF count 0")
        await page.click("CF add")
        await page.waitForText("CF count 1")
        await page.click("CF back to nav")
        await atPath(page, "/cf-nav")
        await page.waitForText("CF nav")
        await page.click("CF go kept")
        await atPath(page, "/cf-kept")
        await page.waitForText("CF kept")
        expect((await page.text()).split("\n")).toContain("CF count 1")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
