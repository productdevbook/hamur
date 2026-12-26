import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

for (const library of ["react", "preact", "vue", "svelte", "solid", "html"])
  browserDescribe(`server islands · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`server-islands-${library}`, `server-islands-${library}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `server-islands-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    const text = (page: Page, id: string) =>
      page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
    const waitText = (page: Page, id: string, expected: string) =>
      page.waitFor(
        () => text(page, id),
        (value) => value === expected,
        `#${id} to read "${expected}"`,
      )
    const islandRequests = (page: Page, name: string) =>
      page.requests.filter((url) => new URL(url).pathname === `/_hamur/islands/${name}`)
    const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))

    browserTest(
      "the page shows the fallback and the island's HTML replaces it after load, with no hydration warning",
      target,
      async (page) => {
        await page.goto("/")
        await waitText(page, "user", "Signed in as Ada")
        expect(await text(page, "user-fallback")).toBeNull()
        expect(islandRequests(page, "User")).toHaveLength(1)
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    if (library !== "html")
      browserTest(
        "a re-render of the parent keeps the swapped HTML and asks for nothing again",
        target,
        async (page) => {
          await page.goto("/")
          await waitText(page, "user", "Signed in as Ada")
          await page.waitFor(
            () =>
              page.evaluate<string | null>(
                `(() => { const button = document.getElementById("bump"); if (!button) return null; button.click(); return button.textContent; })()`,
              ),
            (value) => value !== null && value !== "bumped 0",
            "the page to hydrate",
          )
          const bumped = (await text(page, "bump"))!
          await page.evaluate(`document.getElementById("bump").click()`)
          await page.waitFor(
            () => text(page, "bump"),
            (value) => value !== null && value !== bumped,
            "another re-render",
          )
          expect(await text(page, "user")).toBe("Signed in as Ada")
          expect(islandRequests(page, "User")).toHaveLength(1)
          expect(hydrationWarnings(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

    if (["solid", "svelte", "vue"].includes(library))
      browserTest("a client-mounted greeting follows changed props", target, async (page) => {
        await page.goto("/")
        await waitText(page, "user", "Signed in as Ada")
        await page.evaluate('document.getElementById("to-greeting").click()')
        await waitText(page, "greeting", "Hello Grace")
        await page.click("Change greeting")
        await waitText(page, "greeting", "Hello Ada")
        const requests = islandRequests(page, "Greeting")
        expect(requests).toHaveLength(2)
        expect(new URL(requests[1]!).searchParams.has("props")).toBe(true)
        expect(page.problems()).toEqual([])
      })

    browserTest(
      "sealed props: a server render sends p, and the island renders with the props it was given",
      target,
      async (page) => {
        await page.goto("/greeting")
        await waitText(page, "greeting", "Hello Grace")
        expect(await text(page, "greeting-fallback")).toBeNull()
        if (["solid", "svelte", "vue"].includes(library)) {
          await page.click("Change greeting")
          await page.waitForText("Selected Ada")
          expect(await text(page, "greeting")).toBe("Hello Grace")
          expect(islandRequests(page, "Greeting")).toHaveLength(1)
        }
        const [request] = islandRequests(page, "Greeting")
        expect(new URL(request!).searchParams.has("p")).toBe(true)
        expect(new URL(request!).searchParams.has("props")).toBe(false)
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a client navigation writes the element itself: props in the clear for an island with propsSchema, none for one without",
      target,
      async (page) => {
        await page.goto("/")
        await waitText(page, "user", "Signed in as Ada")
        await page.evaluate(`document.getElementById("to-greeting").click()`)
        await waitText(page, "greeting", "Hello Grace")
        expect(new URL(islandRequests(page, "Greeting").at(-1)!).searchParams.has("props")).toBe(true)
        await page.evaluate(`document.getElementById("to-home").click()`)
        await waitText(page, "user", "Signed in as Ada")
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("an island page holds a server island", target, async (page) => {
      await page.gotoScriptFree("/lone")
      await waitText(page, "user", "Signed in as Ada")
      expect(await text(page, "user-fallback")).toBeNull()
      expect(page.problems()).toEqual([])
    })
  })
