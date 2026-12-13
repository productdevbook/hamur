import { beforeAll, expect } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("app/sw.ts", () => {
  let site: Awaited<ReturnType<typeof previewFixture>> | undefined
  let manual: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    site = await previewFixture("service-worker-html", "service-worker")
    manual = await previewFixture("service-worker-html", "service-worker-manual", (root) =>
      editFile(root, "hamur.config.ts", (source) =>
        source.replace('preset: "static"', 'preset: "static", serviceWorker: { register: false }'),
      ),
    )
  }, SERVER_TIMEOUT)
  const target = { label: "service-worker-html", origin: () => site!.origin, output: () => site?.output() ?? "" }
  const unregistered = {
    label: "service-worker-html-manual",
    origin: () => manual!.origin,
    output: () => manual?.output() ?? "",
  }

  browserTest(
    "the static preset writes .output/public/sw.js as one classic script with its helper bundled in",
    target,
    async () => {
      const text = await readFile(join(site!.root, ".output/public/sw.js"), "utf8")
      expect(text).toContain("service worker answer for")
      expect(text).not.toMatch(/^\s*(?:import|export)\s/m)
    },
  )

  browserTest(
    "the fully hydrated page registers the worker and navigator.serviceWorker.controller is set after one reload",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `navigator.serviceWorker.getRegistration().then((registration) => Boolean(registration && registration.active))`,
          ),
        Boolean,
        "an active service worker",
      )
      expect(
        await page.evaluate<string>(
          `navigator.serviceWorker.getRegistration().then((registration) => registration.scope + " " + registration.active.scriptURL)`,
        ),
      ).toBe(`${site!.origin}/ ${site!.origin}/sw.js`)
      await page.goto("/")
      expect(await page.evaluate<boolean>("navigator.serviceWorker.controller !== null")).toBe(true)
      expect(await page.evaluate<string>(`fetch("/__sw-ping").then((response) => response.text())`)).toBe(
        "service worker answer for /__sw-ping",
      )
      expect(page.problems()).toEqual([])
    },
  )

  for (const path of ["/island", "/island-empty"])
    browserTest(`${path}, an island page, registers the worker after the page's load`, target, async (page) => {
      await page.gotoScriptFree(path)
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `navigator.serviceWorker.getRegistration().then((registration) => registration !== undefined)`,
          ),
        Boolean,
        "a service worker registration",
      )
      expect(
        await page.evaluate<string>(
          `navigator.serviceWorker.getRegistration().then((registration) => registration.scope)`,
        ),
      ).toBe(`${site!.origin}/`)
      expect(page.problems()).toEqual([])
    })

  browserTest("a script-free page registers nothing", target, async (page) => {
    await page.gotoScriptFree("/plain")
    await Bun.sleep(1000)
    expect(
      await page.evaluate<boolean>(
        `navigator.serviceWorker.getRegistration().then((registration) => registration === undefined)`,
      ),
    ).toBe(true)
    expect(page.problems()).toEqual([])
  })

  browserTest("serviceWorker.register: false leaves the registration to the app", unregistered, async (page) => {
    await page.goto("/")
    await Bun.sleep(1000)
    expect(
      await page.evaluate<boolean>(
        `navigator.serviceWorker.getRegistration().then((registration) => registration === undefined)`,
      ),
    ).toBe(true)
    expect(page.problems()).toEqual([])
  })
})
