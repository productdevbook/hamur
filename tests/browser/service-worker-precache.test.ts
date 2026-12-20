import { beforeAll, expect } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("serviceWorker.generate", () => {
  let site: Awaited<ReturnType<typeof previewFixture>> | undefined
  let removing: Awaited<ReturnType<typeof previewFixture>> | undefined
  let single: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    site = await previewFixture("service-worker-precache-html", "service-worker-precache")
    removing = await previewFixture("service-worker-precache-html", "service-worker-unregister", (root) =>
      editFile(root, "hamur.config.ts", (source) => source.replace('generate: "precache"', 'generate: "unregister"')),
    )
    single = await previewFixture("service-worker-precache-html", "service-worker-precache-spa", async (root) => {
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace('preset: "static"', 'preset: "static", ssr: false'),
      )
      await editFile(root, "app/pages/index.ts", (source) =>
        source.replace("</main>", '<a href="/item/7">Item</a></main>'),
      )
      await Bun.write(join(root, "app/styles/item.css"), "h1 { color: rgb(1, 2, 3); }\n")
      await Bun.write(
        join(root, "app/pages/item/[id].ts"),
        `import { useRoute } from "@hamur/adapter-html"\nimport "../../styles/item.css"\nexport default (): string => "<main><h1>Number " + useRoute().params.id + "</h1></main>"\n`,
      )
    })
  }, SERVER_TIMEOUT)
  const precache = {
    label: "service-worker-precache-html",
    origin: () => site!.origin,
    output: () => site?.output() ?? "",
  }
  const spa = {
    label: "service-worker-precache-spa-html",
    origin: () => single!.origin,
    output: () => single?.output() ?? "",
  }
  const unregister = {
    label: "service-worker-unregister-html",
    origin: () => removing!.origin,
    output: () => removing?.output() ?? "",
  }

  browserTest("the build writes sw.js as one classic script without an app/sw.ts", precache, async () => {
    const text = await readFile(join(site!.root, ".output/public/sw.js"), "utf8")
    expect(text).toContain("hamur-")
    expect(text).not.toMatch(/^\s*(?:import|export)\s/m)
  })

  browserTest('generate: "unregister" removes an installed worker and the hamur-* caches', unregister, async (page) => {
    await page.goto("/")
    await page.evaluate(`caches.open("hamur-stale").then(() => navigator.serviceWorker.register("/sw.js"))`)
    await page.waitFor(
      () =>
        page.evaluate<boolean>(
          `navigator.serviceWorker.getRegistration().then((registration) => registration === undefined)`,
        ),
      Boolean,
      "the registration to be removed",
    )
    await page.waitFor(
      () => page.evaluate<boolean>(`caches.keys().then((names) => !names.includes("hamur-stale"))`),
      Boolean,
      "hamur-stale to be deleted",
    )
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "ssr: false: a click to a route with params stays in the document, and an address never visited opens with the server stopped",
    spa,
    async (page) => {
      const shows = (text: string) =>
        page.waitFor(
          () => page.text(),
          (shown) => shown.includes(text),
          `"${text}" on the page`,
        )
      await page.goto("/")
      await shows("Home")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `caches.match("/200.html").then((found) => found !== undefined && navigator.serviceWorker.controller !== null)`,
          ),
        Boolean,
        "a controlling worker with 200.html in its cache",
      )
      await page.evaluate("void (window.kept = true)")
      await page.click("Item")
      await shows("Number 7")
      expect(await page.evaluate<boolean>("window.kept === true")).toBe(true)

      await single!.stop()

      await page.goto("/item/8")
      await shows("Number 8")
      expect(await page.evaluate<string>(`getComputedStyle(document.querySelector("h1")).color`)).toBe("rgb(1, 2, 3)")
      await page.goto("/about")
      await shows("About")
    },
  )

  browserTest(
    "after one online visit a precached page, a public file and a hashed asset answer with the server stopped",
    precache,
    async (page) => {
      await page.goto("/about")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `navigator.serviceWorker.getRegistration().then((registration) => Boolean(registration && registration.active))`,
          ),
        Boolean,
        "an active service worker",
      )
      await page.waitFor(
        () => page.evaluate<boolean>(`caches.keys().then((names) => names.some((name) => name.startsWith("hamur-")))`),
        Boolean,
        "the precache",
      )
      await page.goto("/about")
      expect(await page.evaluate<boolean>("navigator.serviceWorker.controller !== null")).toBe(true)
      await page.waitFor(
        () => page.evaluate<boolean>(`caches.match("/about").then((response) => response !== undefined)`),
        Boolean,
        "/about in the cache",
      )
      const asset = (await readdir(join(site!.root, ".output/public/_hamur"))).find((name) => name.endsWith(".js"))!

      await site!.stop()

      await page.goto("/about")
      expect(await page.text()).toContain("About")
      expect(await page.evaluate<string>(`fetch("/note.txt").then((response) => response.text())`)).toBe(
        "precached public file\n",
      )
      expect(
        await page.evaluate<number>(`fetch("/_hamur/" + ${JSON.stringify(asset)}).then((response) => response.status)`),
      ).toBe(200)
      expect(await page.evaluate<boolean>(`fetch("/not-cached.txt").then(() => false, () => true)`)).toBe(true)
    },
  )
})
