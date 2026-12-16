import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { files } from "../conformance/modules/pwa.ts"
import type { ConformanceLibrary } from "../conformance/module-runner.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  entryLibraries,
  previewChanged,
  rebuild,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

const prepared = (library: string, registerType: string) => async (root: string) => {
  await editFile(
    root,
    "hamur.config.ts",
    (config) =>
      'import pwa from "@hamur/pwa";\n' +
      withUse(config, `pwa({ registerType: "${registerType}" })`).replace(
        "app: {",
        `serviceWorker: { generate: "precache" }, app: {`,
      ),
  )
  for (const [path, content] of Object.entries(files(library as ConformanceLibrary))) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content)
  }
  await mkdir(join(root, "public"), { recursive: true })
  await writeFile(join(root, "public/pwa-build-first.txt"), "first")
}

const state = (page: Page) => page.evaluate<string>(`document.querySelector('[data-pwa="state"]').textContent`)
const flag = (text: string, name: string) => new RegExp(`${name}: true`).test(text)
const press = (page: Page, which: "install" | "update") =>
  page.evaluate<void>(`document.querySelector('[data-pwa="${which}"]').click()`)
const cached = (page: Page, file: string) =>
  page.evaluate<boolean>(`caches.match("/${file}").then((response) => response !== undefined)`)

const controlled = (page: Page) =>
  page.waitFor(
    () => page.evaluate<boolean>("navigator.serviceWorker.controller !== null"),
    Boolean,
    "a worker that controls the page",
  )

browserDescribe("usePwa", () => {
  for (const library of entryLibraries("pwa")) {
    describe(`conformance-${library} · preview with @hamur/pwa`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "pwa", prepared(library, "prompt"))
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${library}-pwa`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest(
        "a beforeinstallprompt event turns installable true in the page, and install() prompts and turns it false",
        target,
        async (page) => {
          await page.goto("/pwa-state")
          await page.waitForPage("PWA module", "/pwa-state")
          await page.settle()
          expect(await state(page)).toContain("installable: false")
          await page.evaluate<void>(`(() => {
          const event = new Event("beforeinstallprompt", { cancelable: true });
          event.prompt = () => { window.__prompted = true; return Promise.resolve(); };
          event.userChoice = Promise.resolve({ outcome: "accepted" });
          window.dispatchEvent(event);
        })()`)
          await page.waitFor(
            () => state(page),
            (text) => flag(text, "installable"),
            "installable: true",
          )
          await press(page, "install")
          await page.waitFor(
            () => state(page),
            (text) => !flag(text, "installable"),
            "installable: false after install()",
          )
          expect(await page.evaluate<boolean>("window.__prompted === true")).toBe(true)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a second build waits as needRefresh, and update() reloads the page onto it",
        target,
        async (page) => {
          await page.goto("/pwa-state")
          await page.waitForPage("PWA module", "/pwa-state")
          await page.waitFor(
            () =>
              page.evaluate<boolean>(
                "navigator.serviceWorker.getRegistration().then((registration) => Boolean(registration && registration.active))",
              ),
            Boolean,
            "an active service worker",
          )
          await page.goto("/pwa-state")
          await controlled(page)
          await page.waitFor(
            () => state(page),
            (text) => flag(text, "offlineReady"),
            "offlineReady: true",
          )
          await page.waitFor(() => cached(page, "pwa-build-first.txt"), Boolean, "the first build in the cache")

          await rm(join(server!.root, "public/pwa-build-first.txt"))
          await writeFile(join(server!.root, "public/pwa-build-second.txt"), "second")
          await rebuild(server!, `conformance-${library}`)

          await page.evaluate<void>(
            "navigator.serviceWorker.getRegistration().then((registration) => registration.update())",
          )
          await page.waitFor(
            () => state(page),
            (text) => flag(text, "needRefresh"),
            "needRefresh: true",
          )
          await page.evaluate<void>("window.__beforeUpdate = true")

          await press(page, "update")
          await page.waitFor(
            () => page.evaluate<boolean>("window.__beforeUpdate === undefined"),
            Boolean,
            "the page reloaded",
          )
          await page.waitFor(
            () => cached(page, "pwa-build-first.txt"),
            (found) => !found,
            "the first build gone from the cache after update()",
          )
          expect(await cached(page, "pwa-build-second.txt")).toBe(true)
          await page.waitFor(
            () => state(page),
            (text) => !flag(text, "needRefresh") && flag(text, "offlineReady"),
            "needRefresh back to false on the new build",
          )
        },
      )
    })
  }
})
