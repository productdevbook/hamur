import { beforeAll, expect } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { png } from "../utils/png.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

interface AppManifest {
  errors: Array<{ message: string }>
  data?: string
}

browserDescribe("@hamur/pwa manifest and icons", () => {
  let site: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    site = await previewFixture("pwa-html", "pwa", (root) => writeFile(join(root, "app/icon.png"), png(512, 512)))
  }, SERVER_TIMEOUT)
  const target = { label: "pwa-html", origin: () => site!.origin, output: () => site?.output() ?? "" }

  browserTest(
    "Chrome reads the manifest without errors, with the generated icons, and finds the app installable",
    target,
    async (page) => {
      await page.goto("/")
      const manifest = (await page.session.send("Page.getAppManifest", {})) as AppManifest
      expect(manifest.errors).toEqual([])
      const data = JSON.parse(manifest.data!) as {
        display: string
        icons: Array<{ src: string; sizes: string; type: string; purpose: string }>
      }
      expect(data.display).toBe("standalone")
      expect(data.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512"])
      for (const icon of data.icons) {
        expect(icon.src).toMatch(/^\/_hamur\/pwa-icon-\d+-[0-9a-f]{8}\.png$/)
        const response = await page.evaluate<{ status: number; cache: string | null; type: string | null }>(
          `fetch(${JSON.stringify(icon.src)}).then((response) => ({ status: response.status, cache: response.headers.get("cache-control"), type: response.headers.get("content-type") }))`,
        )
        expect(response.status).toBe(200)
        expect(response.type).toBe("image/png")
        expect(response.cache).toContain("immutable")
      }
      expect(await page.evaluate<string>(`document.querySelector('meta[name="theme-color"]').content`)).toBe("#102030")
      expect(
        await page.evaluate<string>(`document.querySelector('link[rel="apple-touch-icon"]').getAttribute("sizes")`),
      ).toBe("180x180")
      const installability = (await page.session.send("Page.getInstallabilityErrors", {})) as {
        installabilityErrors: unknown[]
      }
      // Headless Chrome runs every page in an incognito-like profile, which by itself blocks installing.
      expect(
        installability.installabilityErrors.filter(
          (error) => (error as { errorId: string }).errorId !== "in-incognito",
        ),
      ).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("an offline reload of a prerendered page renders it", target, async (page) => {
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

    await site!.stop()

    await page.goto("/about")
    expect(await page.text()).toContain("About")
  })
})
