import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { hydrationWarnings, openHeld, tap, text, type } from "./early-taps.ts"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const FILES: Record<string, string> = {
  "app/components/early.ts": `export default function early(): void {
  document.getElementById("scripted")!.addEventListener("click", (event) => {
    const button = event.currentTarget as HTMLElement
    button.textContent = String(Number(button.textContent) + 1)
  })
}
`,
  "app/pages/tap-rules.tsx": `import { useState, type FormEvent } from "react"
import { useHead } from "@hamur/adapter-react"
import early from "../components/early.ts?script"

export default function TapRules() {
  useHead({ script: [early] })
  const [log, setLog] = useState<string[]>([])
  const [text, setText] = useState("")
  const note = (line: string) => setLog((all) => [...all, line])
  const sent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { submitter } = event.nativeEvent as SubmitEvent
    note("sent " + new URLSearchParams([...new FormData(event.currentTarget, submitter)] as [string, string][]))
  }
  return (
    <main>
      <h1>Tap rules</h1>
      <button id="scripted" type="button">0</button>
      <form id="order" onSubmit={sent}>
        <button name="do" value="keep">Keep</button>
        <button id="remove" name="do" value="remove">Remove</button>
        <button id="elsewhere" name="do" value="move" formAction="/about">Move</button>
      </form>
      <input id="text" aria-label="Text" value={text} onChange={(event) => setText(event.currentTarget.value)} />
      <button id="send" type="button" onClick={() => note("text " + text)}>Send</button>
      <button id="a" type="button" onClick={() => note("a")}>A</button>
      <button id="b" type="button" onClick={() => note("b")}>B</button>
      <select id="many" aria-label="Many" multiple onChange={(event) => note("many " + [...event.currentTarget.selectedOptions].map((option) => option.value))}>
        <option>x</option>
        <option>y</option>
        <option>z</option>
      </select>
      <form onReset={() => note("reset")}>
        <input id="plain" aria-label="Plain" />
        <button id="reset" type="reset">Reset</button>
      </form>
      <svg id="shape" width="40" height="40" onClick={() => note("shape")}><rect width="40" height="40" /></svg>
      <p id="log">{log.join(", ")}</p>
    </main>
  )
}
`,
  "app/islands/TapNarrow.tsx": `export default function TapNarrow() {
  return <form><input type="hidden" name="q" value="1" /><button id="narrow-send">Send</button></form>
}
`,
  "app/pages/tap-media.tsx": `import { Island } from "@hamur/adapter-react"
import TapNarrow from "../islands/TapNarrow.tsx"

export const meta = { hydrate: "islands" }

export default function TapMedia() {
  return <main><h1>Tap media</h1><Island component={TapNarrow} props={{}} on={{ media: "(max-width: 600px)" }} /></main>
}
`,
  "app/components/TapPart.tsx": `export default function TapPart() {
  return <form><input type="hidden" name="q" value="1" /><button id="part-send">Send</button></form>
}
`,
  "app/pages/tap-part.tsx": `import { defineLazyHydrationComponent } from "@hamur/adapter-react"

const Part = defineLazyHydrationComponent({ media: "(max-width: 600px)" }, () => import("../components/TapPart.tsx"))

export default function TapPartPage() {
  return <main><h1>Tap part</h1><Part /></main>
}
`,
}

const NATIVE = 3_000
const path = (page: Page) => page.evaluate<string>("location.pathname + location.search")
const logged = (page: Page, log: string) =>
  page.waitFor(
    () => text(page, "log"),
    (value) => value === log,
    log,
  )

browserDescribe("the rules of a tap before hydration", () => {
  let server: Awaited<ReturnType<typeof previewChanged>> | undefined
  const external = Bun.serve({
    port: 0,
    fetch: () => new Response("<!doctype html><h1>External</h1>", { headers: { "content-type": "text/html" } }),
  })
  beforeAll(async () => {
    server = await previewChanged("react", "early-taps-rules", async (root) => {
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace(
          "export default defineConfig(() => ({",
          "export default defineConfig(() => ({\n  server: { csp: { trustedTypes: true } },",
        ),
      )
      for (const [name, source] of Object.entries(FILES)) await Bun.write(join(root, name), source)
    })
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    void external.stop(true)
    await server?.stop()
  })
  const target = {
    label: "early-taps-rules",
    origin: () => server!.origin,
    output: () => server?.output() ?? "",
  }

  browserTest(
    "a submit button with a formaction goes to its own address at once, with its name and value",
    target,
    async (page) => {
      for (const press of [
        () => tap(page, "elsewhere"),
        () => page.evaluate(`document.getElementById("order").requestSubmit(document.getElementById("elsewhere"))`),
      ]) {
        const hold = await openHeld(page, "/tap-rules")
        await press()
        await page.waitFor(
          () => path(page),
          (at) => at === "/about?do=move",
          "/about?do=move",
        )
        await hold.release()
      }
    },
  )

  browserTest("a form is given back with the button that submitted it", target, async (page) => {
    const hold = await openHeld(page, "/tap-rules")
    await page.evaluate(`document.getElementById("order").requestSubmit(document.getElementById("remove"))`)
    await tap(page, "remove")
    await hold.release()
    await logged(page, "sent do=remove, sent do=remove")
    expect(await path(page)).toBe("/tap-rules")
  })

  browserTest("a tap reaches the listener of the page's script", target, async (page) => {
    const hold = await openHeld(page, "/tap-rules")
    await tap(page, "scripted")
    await hold.release()
    await page.waitFor(
      () => text(page, "scripted"),
      (value) => value === "1",
      "the page script's listener",
    )
  })

  browserTest(
    "only a second click straight after the first on the same element is the same tap",
    target,
    async (page) => {
      const hold = await openHeld(page, "/tap-rules")
      await type(page, "text", "a")
      await tap(page, "send")
      await type(page, "text", "b")
      for (const id of ["send", "a", "b", "b", "a"]) await tap(page, id)
      await hold.release()
      await logged(page, "text a, text ab, a, b, a")
    },
  )

  browserTest("a list of several choices keeps them all", target, async (page) => {
    const hold = await openHeld(page, "/tap-rules")
    await page.evaluate(
      `(() => { const { options } = document.getElementById("many"); options[0].selected = options[2].selected = true; for (const type of ["input", "change"]) options[0].parentElement.dispatchEvent(new Event(type, { bubbles: true })); })()`,
    )
    await hold.release()
    await logged(page, "many x,z")
  })

  browserTest("a form is reset once, and what was typed after the reset stays", target, async (page) => {
    const hold = await openHeld(page, "/tap-rules")
    await page.evaluate("(window.__resets = 0, document.addEventListener('reset', () => window.__resets++, true))")
    await type(page, "plain", "old")
    await tap(page, "reset")
    await hold.release()
    await logged(page, "reset")
    await page.settle()
    expect(await page.evaluate("[window.__resets, document.getElementById('plain').value]")).toEqual([1, ""])
  })

  browserTest("a tap on an SVG is let go to the page's own listener when nothing hydrates", target, async (page) => {
    const hold = await openHeld(page, "/tap-rules")
    await page.evaluate(
      "(window.__shapes = 0, document.getElementById('shape').addEventListener('click', () => window.__shapes++))",
    )
    await tap(page, "shape")
    await page.waitFor(
      () => page.evaluate<number>("window.__shapes"),
      (count) => count === 1,
      "the listener",
      15_000,
    )
    await hold.release()
  })

  browserTest("app modules that fail end the holding: a form works by itself at once", target, async (page) => {
    const manifest = (await Bun.file(join(server!.root, ".output/server/manifest.json")).json()) as {
      app: { js: string[] }
    }
    await page.failRequests(new URL(manifest.app.js[0]!, "http://x").pathname)
    await page.session.send("Page.navigate", { url: new URL("/tap-rules", page.origin).href })
    await page.waitFor(
      async () => page.documents.length,
      (count) => count === 2,
      "the one reload",
    )
    await page.waitForText("Tap rules")
    await tap(page, "remove")
    await page.waitFor(
      () => path(page),
      (at) => at === "/tap-rules?do=remove",
      "the native submission",
      NATIVE,
    )
  })

  for (const [name, id] of [
    ["island", "narrow-send"],
    ["part", "part-send"],
  ] as const)
    browserTest(
      `a form in a media ${name} whose query does not match works by itself at once`,
      target,
      async (page) => {
        const at = name === "island" ? "/tap-media" : "/tap-part"
        const hold = await openHeld(page, at)
        await tap(page, id)
        await hold.release()
        await page.waitFor(
          () => path(page),
          (shown) => shown === `${at}?q=1`,
          "the native submission",
          NATIVE,
        )
        await page.session.send("Page.navigate", { url: new URL(at, page.origin).href })
        await page.waitFor(
          () =>
            page.evaluate<boolean>(
              `location.search === "" && __hamur_taps.done.has(document.getElementById(${JSON.stringify(id)}).closest("hamur-island,#__hamur"))`,
            ),
          Boolean,
          "the page to hydrate around it",
        )
        await tap(page, id)
        await page.waitFor(
          () => path(page),
          (shown) => shown === `${at}?q=1`,
          "the native submission",
          NATIVE,
        )
      },
    )

  browserTest("a tap held when the visitor leaves does not fire on the way back", target, async (page) => {
    await page.session.send("Network.setCacheDisabled", { cacheDisabled: false })
    await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
      source: "window.__shows = []; addEventListener('pageshow', (event) => window.__shows.push(event.persisted))",
    })
    await page.goto("/tap-rules")
    await page.evaluate(
      `(() => { const root = document.getElementById("__hamur"); __hamur_taps.done.delete(root); window.__shows = [] })()`,
    )
    await tap(page, "remove")
    await page.session.send("Page.navigate", { url: external.url.href })
    await page.waitFor(
      () => page.evaluate<string>("location.href"),
      (href) => href === external.url.href,
      "the external page",
    )
    await page.back()
    await page.waitFor(
      () => page.evaluate<boolean[]>("window.__shows ?? []"),
      (shows) => shows.length > 0,
      "the return",
    )
    expect(await page.evaluate<boolean[]>("window.__shows")).toEqual([true])
    await Bun.sleep(11_000)
    expect([await path(page), await text(page, "log")]).toEqual(["/tap-rules", ""])
  })

  browserTest(
    "text an input method is still composing is not touched, and the finished text reaches the field's handler",
    target,
    async (page) => {
      const hold = await openHeld(page, "/tap-rules")
      await tap(page, "text")
      await page.session.send("Input.imeSetComposition", { text: "に", selectionStart: 1, selectionEnd: 1 })
      await page.evaluate(
        "(window.__composition = [], document.addEventListener('compositionend', (event) => window.__composition.push(event.data)))",
      )
      await hold.release()
      await page.waitFor(
        () => page.evaluate<boolean>("__hamur_taps.done.has(document.getElementById('__hamur'))"),
        Boolean,
        "the page to hydrate",
      )
      expect(await page.evaluate("[window.__composition, document.getElementById('text').value]")).toEqual([[], "に"])
      await page.session.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 })
      await page.session.send("Input.insertText", { text: "日本" })
      await tap(page, "send")
      await logged(page, "text 日本")
    },
  )

  browserTest("taps are given back under require-trusted-types-for", target, async (page) => {
    await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
      source:
        "window.__csp = []; document.addEventListener('securitypolicyviolation', (event) => window.__csp.push(event.violatedDirective), true)",
    })
    const hold = await openHeld(page, "/tap-rules")
    await tap(page, "a")
    await hold.release()
    await logged(page, "a")
    expect(await page.evaluate("window.__csp")).toEqual([])
    expect(hydrationWarnings(page)).toEqual([])
    expect(page.problems()).toEqual([])
  })
})
