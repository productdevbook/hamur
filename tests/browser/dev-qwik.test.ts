import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { atLeast } from "../../packages/hamur/src/shared/runtimes.ts"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFile,
  editFileAtomically,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const COUNTER = "app/components/counter.tsx"
const NOTE = "app/utils/note.ts"
const STYLE = "app/pages/home.css"
const COLOR = `getComputedStyle(document.querySelector("h1")).color`
const SYMBOL_URL = /\/_hamur\/qwik\/(\w+)\.js$/
const NOT_ACCEPTED = /Hot update was not accepted/

type Server = Awaited<ReturnType<typeof devFixture>>

const symbolsRequested = (page: Page, from: number): string[] =>
  page.requests.slice(from).flatMap((url) => SYMBOL_URL.exec(new URL(url).pathname)?.[1] ?? [])

async function reloaded(page: Page, documents: number, what: string): Promise<void> {
  await page.waitFor(
    async () => page.documents.length,
    (count) => count > documents,
    what,
  )
  await page.settle()
}

async function counts(page: Page): Promise<void> {
  await page.click("Count: 0")
  await page.waitForText("Count: 1")
  await page.click("Count: 1")
  await page.waitForText("Count: 2")
}

browserDescribe("qwik · dev", () => {
  describe("qwik-dev · hamur dev", () => {
    let server: Server | undefined
    beforeAll(async () => void (server = await devFixture("qwik-dev", "qwik-dev")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const dev = { label: "qwik-dev", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(
      "the counter resumes and counts; its first click requests the core's _run and the handler from /_hamur/qwik/",
      dev,
      async (page) => {
        await page.goto("/")
        await page.waitForLines(["Qwik dev", "counter v1", "helper v1", "Count: 0"])
        const before = page.requests.length
        await page.click("Count: 0")
        await page.waitForText("Count: 1")
        const first = symbolsRequested(page, before)
        expect(first).toHaveLength(2)
        expect(
          first.some((symbol) => /^run_qrl_run_\w+$/.test(symbol)),
          first.join(", "),
        ).toBe(true)
        expect(
          first.some((symbol) => /_q_e_click_\w+$/.test(symbol)),
          first.join(", "),
        ).toBe(true)
        const again = page.requests.length
        await page.click("Count: 1")
        await page.waitForText("Count: 2")
        expect(symbolsRequested(page, again)).toEqual([])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("an edit of the component reloads the page with a clean console", dev, async (page) => {
      await page.goto("/")
      await page.click("Count: 0")
      await page.waitForText("Count: 1")
      const documents = page.documents.length

      await editFile(server!.root, COUNTER, (source) => source.replace("counter v1", "counter v2"))
      await reloaded(page, documents, "a reload after the component edit")
      await page.waitForLines(["counter v2", "Count: 0"])
      await counts(page)
      expect(page.console.filter((entry) => NOT_ACCEPTED.test(entry.text))).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest("an edit of a helper module the counter imports reloads the page", dev, async (page) => {
      await page.goto("/")
      const documents = page.documents.length

      await editFile(server!.root, NOTE, (source) => source.replace("helper v1", "helper v2"))
      await reloaded(page, documents, "a reload after the helper edit")
      await page.waitForLines(["helper v2", "Count: 0"])
      await counts(page)
      expect(page.console.filter((entry) => NOT_ACCEPTED.test(entry.text))).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest("a CSS edit updates the page without a reload", dev, async (page) => {
      await page.goto("/")
      await page.click("Count: 0")
      await page.waitForText("Count: 1")
      expect(await page.evaluate<string>(COLOR)).toBe("rgb(10, 20, 30)")

      await editFile(server!.root, STYLE, (source) => source.replace("rgb(10, 20, 30)", "rgb(200, 100, 50)"))
      await page.waitFor(
        () => page.evaluate<string>(COLOR),
        (color) => color === "rgb(200, 100, 50)",
        "the new color",
      )
      expect((await page.text()).split("\n")).toContain("Count: 1")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "an optimizer error shows in Bun's overlay with its C02 line, and the fixed edit reloads",
      dev,
      async (page) => {
        const good = await Bun.file(join(server!.root, COUNTER)).text()
        await page.goto("/")

        await editFileAtomically(server!.root, COUNTER, (source) =>
          source
            .replace(
              "const count = useSignal(0)",
              "const count = useSignal(0)\n  function local() {\n    return 1\n  }",
            )
            .replace("onClick$={() => count.value++}", "onClick$={() => (count.value += local())}"),
        )
        await page.waitFor(
          () => fetch(`${server!.origin}/_hamur/shell`).then((response) => response.status),
          (status) => status === 500,
          "the failed client build",
        )
        // The old document shows the overlay too; written before the reloaded one is in, the fix would reach the reload instead of reloading it.
        await page.evaluate("window.beforeFailedReload = true")
        await page.session.send("Page.reload", {})
        const overlay = await page.waitFor(
          () =>
            page.evaluate<string>(
              `(() => { if (window.beforeFailedReload || document.readyState !== "complete") return ""; const overlay = document.querySelector("bun-hmr"); return overlay && getComputedStyle(overlay).display === "block" ? overlay.shadowRoot?.textContent ?? "" : "" })()`,
            ),
          (text) => text.includes("C02"),
          "Bun's overlay with the optimizer error in the reloaded page",
        )
        expect(overlay).toMatch(
          /app\/components\/counter\.tsx(?:\(\d+,\d+\))?: error C02: Reference to identifier 'local' can not be used inside a Qrl\(\$\) scope because it's a function/,
        )

        const documents = page.documents.length
        await Bun.write(join(server!.root, COUNTER), good)
        await reloaded(page, documents, "a reload after the fix")
        await page.waitForLines(["Qwik dev", "Count: 0"])
        await counts(page)
        expect(page.console.filter((entry) => /TypeError|QWIK ERROR/.test(entry.text))).toEqual([])
      },
    )
  })

  describe("qwik-imports · hamur dev", () => {
    let server: Server | undefined
    beforeAll(async () => void (server = await devFixture("qwik-imports", "qwik-imports")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const imports = { label: "qwik-imports", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(
      "a #app/ and a #shared/ import work in the body and in the handler and task split out of it",
      imports,
      async (page) => {
        await page.goto("/")
        await page.waitForLines(["Body: app body, shared body", "Click: none", "Task: none"])
        await page.click("Click: none")
        await page.waitForLines(["Click: app click, shared click", "Task: app task shared task"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })

  describe("qwik-parts · hamur dev", () => {
    let server: Server | undefined
    beforeAll(async () => void (server = await devFixture("qwik-parts", "qwik-parts")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const parts = { label: "qwik-parts", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest("a client-only component far below the fold renders after load", parts, async (page) => {
      await page.goto("/client-below")
      await page.waitForLines(["Client below", "Map: below"])
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})

browserDescribe("Bun on its own, a module that imports itself (oven-sh/bun#40248)", () => {
  const fixed = atLeast(Bun.version, "1.5.0")
  let child: Bun.Subprocess<"ignore", "pipe", "inherit"> | undefined
  let origin = ""
  beforeAll(async () => {
    child = Bun.spawn([process.execPath, join(import.meta.dir, "../fixtures/bun-self-import/server.ts")], {
      cwd: join(import.meta.dir, "../fixtures/bun-self-import"),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "inherit",
    })
    let text = ""
    for await (const chunk of child.stdout) {
      text += new TextDecoder().decode(chunk)
      const url = /READY (\S+)/.exec(text)?.[1]
      if (url) {
        origin = url.replace(/\/$/, "")
        break
      }
    }
    if (!origin) throw new Error(`the self-import page did not start:\n${text}`)
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    child?.kill()
    await child?.exited
  })

  browserTest(
    fixed ? "reads its own export in the dev bundler" : "gets a null namespace from the dev bundler before Bun 1.5.0",
    { label: "bun-self-import", origin: () => origin },
    async (page) => {
      await page.gotoScriptFree("/")
      if (fixed) {
        await page.waitFor(
          () => page.evaluate<string | null>("document.body.dataset.answer ?? null"),
          (answer) => answer === "42",
          "the module's answer",
        )
        expect(page.problems()).toEqual([])
        return
      }
      const reported = await page.waitFor(
        async () => page.problems().join("\n"),
        (text) => text.includes("TypeError"),
        "the module's TypeError",
      )
      expect(reported).toContain("TypeError: Cannot read properties of null (reading 'answer')")
      expect(await page.evaluate<string | null>("document.body.dataset.answer ?? null")).toBeNull()
    },
  )
})
