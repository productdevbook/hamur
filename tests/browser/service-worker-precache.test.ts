import { beforeAll, expect } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewFixture, rebuild, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("serviceWorker.generate", () => {
  let site: Awaited<ReturnType<typeof previewFixture>> | undefined
  let removing: Awaited<ReturnType<typeof previewFixture>> | undefined
  let excluding: Awaited<ReturnType<typeof previewFixture>> | undefined
  let single: Awaited<ReturnType<typeof previewFixture>> | undefined
  let released: Awaited<ReturnType<typeof previewFixture>> | undefined
  const release = async (root: string, name: string) => {
    const links = '<a href="/">Home</a><a href="/about">About</a>'
    await Bun.write(
      join(root, "app/pages/index.ts"),
      `export default (): string => '<main><h1>Home of ${name}</h1>${links}</main>'\n`,
    )
    await Bun.write(
      join(root, "app/pages/about.ts"),
      `export default (): string => '<main><h1>About of ${name}</h1>${links}</main>'\n`,
    )
    await Bun.write(
      join(root, "app/pages/item/[id].ts"),
      `import { useRoute } from "@hamur/adapter-html"\nexport default (): string => '<main><h1>Item ' + useRoute().params.id + ' of ${name}</h1>${links}</main>'\n`,
    )
  }
  beforeAll(async () => {
    site = await previewFixture("service-worker-precache-html", "service-worker-precache")
    removing = await previewFixture("service-worker-precache-html", "service-worker-unregister", (root) =>
      editFile(root, "hamur.config.ts", (source) => source.replace('generate: "precache"', 'generate: "unregister"')),
    )
    excluding = await previewFixture("service-worker-precache-html", "service-worker-exclude", async (root) => {
      await Bun.write(join(root, "app/locales/tr.ts"), `export default "locale on demand"\n`)
      await editFile(
        root,
        "app/pages/about.ts",
        (source) =>
          `if (typeof document !== "undefined") Object.assign(globalThis, { locale: () => import("../locales/tr.ts").then((file) => file.default) })\n${source}`,
      )
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace('generate: "precache"', 'generate: "precache", exclude: ["app/locales/**"]'),
      )
    })
    single = await previewFixture("service-worker-precache-html", "service-worker-precache-spa", async (root) => {
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace('preset: "static"', 'preset: "static", ssr: false'),
      )
      await editFile(root, "app/pages/index.ts", (source) =>
        source.replace("</main>", '<a href="/item/7">Item</a></main>'),
      )
      await Bun.write(join(root, "app/styles/item.css"), "h1 { color: rgb(1, 2, 3); }\n")
      await Bun.write(join(root, "app/pages/reset.ts"), `export default (): string => "<main><h1>Reset</h1></main>"\n`)
      await Bun.write(
        join(root, "app/pages/item/[id].ts"),
        `import { useRoute } from "@hamur/adapter-html"\nimport "../../styles/item.css"\nexport default (): string => "<main><h1>Number " + useRoute().params.id + "</h1></main>"\n`,
      )
    })
    released = await previewFixture(
      "service-worker-precache-html",
      "service-worker-precache-releases",
      async (root) => {
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace('preset: "static"', 'preset: "static", ssr: false'),
        )
        await release(root, "A")
      },
    )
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
  const releases = {
    label: "service-worker-precache-releases-html",
    origin: () => released!.origin,
    output: () => released?.output() ?? "",
  }
  const unregister = {
    label: "service-worker-unregister-html",
    origin: () => removing!.origin,
    output: () => removing?.output() ?? "",
  }

  const exclude = {
    label: "service-worker-exclude-html",
    origin: () => excluding!.origin,
    output: () => excluding?.output() ?? "",
  }

  browserTest("the build writes sw.js as one classic script without an app/sw.ts", precache, async () => {
    const text = await readFile(join(site!.root, ".output/public/sw.js"), "utf8")
    expect(text).toContain("hamur:")
    expect(text).not.toMatch(/^\s*(?:import|export)\s/m)
  })

  browserTest(
    'generate: "unregister" removes an installed worker and the caches of the app',
    unregister,
    async (page) => {
      await page.goto("/")
      await page.evaluate(`caches.open("hamur:/:stale").then(() => navigator.serviceWorker.register("/sw.js"))`)
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `navigator.serviceWorker.getRegistration().then((registration) => registration === undefined)`,
          ),
        Boolean,
        "the registration to be removed",
      )
      await page.waitFor(
        () => page.evaluate<boolean>(`caches.keys().then((names) => !names.includes("hamur:/:stale"))`),
        Boolean,
        "hamur:/:stale to be deleted",
      )
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "ssr: false: visits with a query leave the cache holding the install set and the listed page, no key with a query, and an empty answers cache",
    spa,
    async (page) => {
      const entries = () =>
        page.evaluate<string[]>(
          `caches.keys().then(async (names) => (await Promise.all(names.map(async (name) => (await (await caches.open(name)).keys()).map((request) => name + " " + request.url)))).flat())`,
        )
      await page.goto("/")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `caches.match("/200.html").then((found) => found !== undefined && navigator.serviceWorker.controller !== null)`,
          ),
        Boolean,
        "a controlling worker with 200.html in its cache",
      )
      for (const path of ["/reset?token=abc", "/item/9?x=1", "/?utm_source=x"]) await page.goto(path)
      await page.waitFor(entries, (keys) => keys.some((key) => key.endsWith("/reset")), "/reset in the cache")
      const keys = await entries()
      expect(keys.filter((key) => key.includes("?") || key.includes("token") || key.includes("utm"))).toEqual([])
      expect(keys.filter((key) => key.split(" ")[0]!.endsWith("-answers"))).toEqual([])
      expect(keys.filter((key) => key.includes("/item/"))).toEqual([])
    },
  )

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
    "ssr: false: while a newer release waits, the active worker opens its own release offline and a click stays in the document",
    releases,
    async (page) => {
      const shows = (text: string) =>
        page.waitFor(
          () => page.text(),
          (shown) => shown.includes(text),
          `"${text}" on the page`,
        )
      await page.goto("/")
      await shows("Home of A")
      await page.waitFor(
        () => page.evaluate<boolean>("navigator.serviceWorker.controller !== null"),
        Boolean,
        "a controlling worker",
      )

      await release(released!.root, "B")
      await rebuild(released!, "service-worker-precache-html")
      await page.goto("/")
      await shows("Home of B")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `navigator.serviceWorker.getRegistration().then((registration) => Boolean(registration && registration.waiting))`,
          ),
        Boolean,
        "the worker of B to wait",
      )
      await page.goto("/about")
      await shows("About of B")

      await released!.stop()

      await page.goto("/item/9")
      await shows("Item 9 of A")
      await page.evaluate("void (window.kept = true)")
      await page.click("Home")
      await shows("Home of A")
      await page.click("About")
      await shows("About of A")
      expect(await page.evaluate<boolean>("window.kept === true")).toBe(true)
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
        () =>
          page.evaluate<boolean>(`caches.keys().then((names) => names.some((name) => name.startsWith("hamur:/:")))`),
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
      expect(
        await page.evaluate<string>(
          `fetch("/manifest.webmanifest").then(async (response) => response.status + " " + (await response.json()).name)`,
        ),
      ).toBe("200 Precache fixture")
    },
  )

  browserTest(
    "a chunk serviceWorker.exclude leaves out is not in the precache, is stored on its first use and then answers offline",
    exclude,
    async (page) => {
      const dir = join(excluding!.root, ".output/public/_hamur")
      const names = (await readdir(dir)).filter((name) => name.endsWith(".js"))
      const texts = await Promise.all(names.map((name) => readFile(join(dir, name), "utf8")))
      const chunk = `/_hamur/${names[texts.findIndex((text) => text.includes("locale on demand"))]}`
      const cached = () =>
        page.evaluate<boolean>(`caches.match(${JSON.stringify(chunk)}).then((response) => response !== undefined)`)
      const ready = () =>
        page.waitFor(() => page.evaluate<boolean>(`typeof locale === "function"`), Boolean, "the page's script")

      await page.goto("/about")
      await page.waitFor(
        () => page.evaluate<boolean>("navigator.serviceWorker.controller !== null"),
        Boolean,
        "a service worker that controls the page",
      )
      await page.goto("/about")
      await ready()
      expect(await cached()).toBe(false)
      expect(await page.evaluate<string>("locale()")).toBe("locale on demand")
      await page.waitFor(cached, Boolean, "the chunk in the cache")

      await excluding!.stop()
      await page.goto("/about")
      await ready()
      expect(await page.evaluate<string>("locale()")).toBe("locale on demand")
    },
  )
})
