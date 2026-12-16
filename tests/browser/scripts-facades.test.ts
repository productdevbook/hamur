import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { pagePath, type ConformanceLibrary } from "../conformance/module-runner.ts"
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

const FACADE_LIBRARIES = (["react", "vue", "html"] as const satisfies readonly ConformanceLibrary[]).filter((library) =>
  LIBRARIES.includes(library),
)

const GA_PAGES = [
  { name: "a", next: "b", link: "Go to B" },
  { name: "b", next: "c", link: "Go to C" },
  { name: "c", next: "a", link: "Go to A" },
] as const

/** One page with a YouTube facade between two paragraphs, and three pages that each hold a `GoogleAnalytics` and a link to the next. */
function pages(library: ConformanceLibrary): Record<string, string> {
  const adapter = `@hamur/adapter-${library}`
  const entry = `@hamur/scripts/${library}`
  const files: Record<string, string> = {}
  if (library === "html") {
    files[pagePath(library, "facade-video")] = `import { YouTubePlayer } from "${entry}";

export default function Page(): string {
  return \`<main><h1>Facade video</h1><p>Before the video</p>\${YouTubePlayer({ videoId: "dQw4w9WgXcQ", title: "Demo" })}<p id="after">After the video</p></main>\`;
}
`
  } else if (library === "vue") {
    files[pagePath(library, "facade-video")] = `<script setup lang="ts">
import { YouTubePlayer } from "${entry}";
</script>

<template>
  <main><h1>Facade video</h1><p>Before the video</p><YouTubePlayer video-id="dQw4w9WgXcQ" title="Demo" /><p id="after">After the video</p></main>
</template>
`
  } else {
    files[pagePath(library, "facade-video")] = `import { YouTubePlayer } from "${entry}";

export default function Page() {
  return <main><h1>Facade video</h1><p>Before the video</p><YouTubePlayer videoId="dQw4w9WgXcQ" title="Demo" /><p id="after">After the video</p></main>;
}
`
  }
  for (const { name, next, link } of GA_PAGES) {
    const title = `GA ${name.toUpperCase()}`
    const path = pagePath(library, `facade-ga-${name}`)
    const to = `/facade-ga-${next}`
    if (library === "html") {
      files[path] = `import { Link, useHead } from "${adapter}";
import { GoogleAnalytics } from "${entry}";

export default function Page(): string {
  useHead({ title: "${title}" });
  return \`<main>\${GoogleAnalytics({ id: "G-TEST1" })}<h1>${title}</h1>\${Link({ to: "${to}", children: "${link}" })}</main>\`;
}
`
    } else if (library === "vue") {
      files[path] = `<script setup lang="ts">
import { Link, useHead } from "${adapter}";
import { GoogleAnalytics } from "${entry}";

useHead({ title: "${title}" });
</script>

<template>
  <main><GoogleAnalytics id="G-TEST1" /><h1>${title}</h1><Link to="${to}">${link}</Link></main>
</template>
`
    } else {
      files[path] = `import { Link, useHead } from "${adapter}";
import { GoogleAnalytics } from "${entry}";

export default function Page() {
  useHead({ title: "${title}" });
  return <main><GoogleAnalytics id="G-TEST1" /><h1>${title}</h1><Link to="${to}">${link}</Link></main>;
}
`
    }
  }
  return files
}

const PIXEL = Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), (char) =>
  char.charCodeAt(0),
)

/** A fake IFrame API: `YT.Player` puts an iframe where its target element was and keeps its options. */
const YOUTUBE_API = `window.YT = {
  loaded: 1,
  ready(callback) { callback(); },
  Player: function (target, options) {
    const frame = document.createElement("iframe");
    frame.setAttribute("data-yt", options.videoId);
    frame.setAttribute("width", options.width);
    frame.setAttribute("height", options.height);
    frame.src = "about:blank";
    target.replaceWith(frame);
    window.__ytOptions = options;
    this.destroy = () => frame.remove();
    options.events.onReady({ target: { getIframe: () => frame } });
  },
};
`

type Stub = { type: string; body: string | Uint8Array }

/** Answers every request to another origin: a host with a stub gets it, any other fails loudly, so nothing reaches the internet. */
async function stubExternal(page: Page, stubs: Record<string, Stub>): Promise<void> {
  page.session.on("Fetch.requestPaused", (params) => {
    const url = new URL(params.request.url)
    if (url.origin === page.origin || !/^https?:$/.test(url.protocol))
      return void page.session.send("Fetch.continueRequest", { requestId: params.requestId }).catch(() => {})
    const stub = stubs[url.hostname]
    if (!stub)
      return void page.session
        .send("Fetch.failRequest", { requestId: params.requestId, errorReason: "ConnectionRefused" })
        .catch(() => {})
    void page.session
      .send("Fetch.fulfillRequest", {
        requestId: params.requestId,
        responseCode: 200,
        responseHeaders: [
          { name: "Content-Type", value: stub.type },
          { name: "Access-Control-Allow-Origin", value: "*" },
        ],
        body: Buffer.from(stub.body).toString("base64"),
      })
      .catch(() => {})
  })
  await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] })
}

const onEveryDocument = (page: Page, source: string) =>
  page.session.send("Page.addScriptToEvaluateOnNewDocument", { source })

const vendorRequests = (page: Page) =>
  page.requests.filter((url) => /(^|\.)(youtube|youtube-nocookie)\.com$/.test(new URL(url).hostname))

const box = (page: Page) =>
  page.evaluate<{ root: { width: number; height: number }; after: number }>(`(() => {
    const rect = document.querySelector("[data-hamur-facade]").getBoundingClientRect();
    return { root: { width: rect.width, height: rect.height }, after: document.getElementById("after").getBoundingClientRect().top + scrollY };
  })()`)

const pageViews = (page: Page) =>
  page.evaluate<{ title: string; path: string }[]>(
    `(window.__gtag ?? []).filter((call) => call[0] === "event" && call[1] === "page_view").map((call) => ({ title: call[2].page_title, path: call[2].page_path }))`,
  )

browserDescribe("@hamur/scripts facade components", () => {
  for (const library of FACADE_LIBRARIES) {
    describe(`conformance-${library} · preview with the facade components`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "scripts-facades", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (config) => 'import scripts from "@hamur/scripts";\n' + withUse(config, "scripts()"),
          )
          for (const [path, content] of Object.entries(pages(library))) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-scripts-facades`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a YouTubePlayer makes no youtube.com request before the click, then the player replaces the thumbnail in the same box with no layout shift",
        target,
        async (page) => {
          await stubExternal(page, {
            "i.ytimg.com": { type: "image/gif", body: PIXEL },
            "www.youtube.com": { type: "text/javascript", body: YOUTUBE_API },
          })
          await onEveryDocument(
            page,
            `window.__cls = 0; new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({ type: "layout-shift", buffered: true });`,
          )
          await page.goto("/facade-video")
          await page.waitForPage("Facade video", "/facade-video")
          await page.settle()
          await Bun.sleep(500)
          expect(
            await page.evaluate<string[]>(
              `[...document.querySelectorAll("[data-hamur-facade] img")].map((img) => img.src)`,
            ),
          ).toEqual(["https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"])
          expect(
            await page.evaluate<string>(
              `document.querySelector("[data-hamur-facade] button").getAttribute("aria-label")`,
            ),
          ).toBe("Play video: Demo")
          expect(vendorRequests(page)).toEqual([])
          const before = await box(page)
          const shifted = await page.evaluate<number>("window.__cls")

          await page.click("▶")
          await page.waitFor(
            () =>
              page.evaluate<boolean>(
                `document.querySelector('[data-hamur-facade] iframe[data-yt="dQw4w9WgXcQ"]') !== null`,
              ),
            Boolean,
            "the player in the facade",
          )
          await Bun.sleep(300)

          expect(vendorRequests(page).map((url) => new URL(url).href)).toEqual(["https://www.youtube.com/iframe_api"])
          expect(await page.evaluate<number>("window.__ytOptions.playerVars.autoplay")).toBe(1)
          expect(
            await page.evaluate<boolean>(
              `document.querySelector("[data-hamur-facade] img, [data-hamur-facade] button") === null`,
            ),
          ).toBe(true)
          expect(
            await page.evaluate<boolean>(`!document.querySelector("[data-hamur-facade]").hasAttribute("aria-busy")`),
          ).toBe(true)
          expect(await box(page)).toEqual(before)
          expect(await page.evaluate<number>("window.__cls")).toBe(shifted)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a GoogleAnalytics with a mocked gtag records one page_view per client navigation, and none for the first load",
        target,
        async (page) => {
          await stubExternal(page, { "www.googletagmanager.com": { type: "text/javascript", body: "/* gtag.js */" } })
          await onEveryDocument(
            page,
            `window.__gtag = []; window.gtag = function () { window.__gtag.push(Array.from(arguments)); };`,
          )
          await page.goto("/facade-ga-a")
          await page.waitForPage("GA A", "/facade-ga-a")
          await page.waitFor(
            async () => page.requests.some((url) => new URL(url).pathname === "/gtag/js"),
            Boolean,
            "the gtag script",
          )
          await Bun.sleep(300)
          expect(await pageViews(page)).toEqual([])

          await page.click("Go to B")
          await page.waitForPage("GA B", "/facade-ga-b")
          await page.waitFor(
            () => pageViews(page),
            (seen) => seen.length === 1,
            "the first page view",
          )
          await page.click("Go to C")
          await page.waitForPage("GA C", "/facade-ga-c")
          await page.waitFor(
            () => pageViews(page),
            (seen) => seen.length >= 2,
            "the second page view",
          )
          await Bun.sleep(300)

          expect(await pageViews(page)).toEqual([
            { title: "GA B · Conformance", path: "/facade-ga-b" },
            { title: "GA C · Conformance", path: "/facade-ga-c" },
          ])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})
